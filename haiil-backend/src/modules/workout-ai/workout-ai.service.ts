import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma.service';
import { LlmCoachService } from './llm-coach.service';
import { ExerciseDbService } from './exercise-db.service';
import {
  createPrismaPoolShim,
  generatePersonalizedWorkoutFromDb,
  analyzeWorkoutHistoryTelemetry,
  analyzeMemberBlueprint,
  computeEarnedFitnessLevel,
} from './workout-adapter.engine';

@Injectable()
export class WorkoutAiService {
  private readonly logger = new Logger(WorkoutAiService.name);
  private schemaReady = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmCoach: LlmCoachService,
    private readonly exerciseDb: ExerciseDbService,
  ) {}

  private async ensureWorkoutSchema() {
    if (this.schemaReady) return;
    try {
      await this.prisma.$executeRawUnsafe(`
        ALTER TABLE workout_logs
          ADD COLUMN IF NOT EXISTS session_status VARCHAR(32) DEFAULT 'completed',
          ADD COLUMN IF NOT EXISTS termination_reason VARCHAR(64),
          ADD COLUMN IF NOT EXISTS planned_sets INT,
          ADD COLUMN IF NOT EXISTS session_id VARCHAR(64),
          ADD COLUMN IF NOT EXISTS external_weight_kg NUMERIC(6,2),
          ADD COLUMN IF NOT EXISTS load_detail JSONB
      `);
      // Older databases miss this column, and the profile update below needs it.
      await this.prisma.$executeRawUnsafe(`
        ALTER TABLE user_profiles
          ADD COLUMN IF NOT EXISTS readiness_energy VARCHAR(16) DEFAULT 'normal'
      `);
      this.schemaReady = true;
    } catch (e: any) {
      this.logger.warn('ensureWorkoutSchema note: ' + e?.message);
    }
  }

  private getAddisDateStr(offsetDays = 0, dateObj = new Date()): string {
    const addisMs = dateObj.getTime() + 3 * 3600 * 1000;
    const d = new Date(addisMs);
    if (offsetDays !== 0) d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }

  private async resolveAppUser(contact: string) {
    const clean = String(contact || '').trim();
    if (!clean) return null;
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;

    const rows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT user_id, name, email, phone
       FROM app_users
       WHERE LOWER(email) = LOWER($1) OR phone = $1 OR phone = $2
       ORDER BY (CASE WHEN phone = $1 OR LOWER(email) = LOWER($1) THEN 0 ELSE 1 END) ASC, created_at DESC
       LIMIT 1`,
      clean,
      altPhone,
    );
    return rows?.[0] || null;
  }

  private isRestWeekday(isoDate: string, restDays: string[]): boolean {
    const name = new Date(`${isoDate}T12:00:00Z`)
      .toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
      .toLowerCase();
    const set = new Set((restDays || []).map((d) => String(d).toLowerCase()));
    return set.has(name) || set.has('rest');
  }

  private previousIsoDate(isoDate: string): string {
    const d = new Date(`${isoDate}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().split('T')[0];
  }

  private async computeLiveStreak(
    userId: string,
    storedStreak = 0,
    totalWorkouts = 0,
    updatedAt: any = null,
    restDays: string[] = [],
  ): Promise<number> {
    const todayIso = this.getAddisDateStr(0);
    const yestIso = this.getAddisDateStr(-1);
    const dateSet = new Set<string>();

    const gmRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT id FROM "GymMember" WHERE "appUserId" = $1::uuid LIMIT 1`,
      userId,
    ).catch(() => []);
    const memberId = gmRows?.[0]?.id || null;

    const [wDates, attDates, gymAttDates] = await Promise.all([
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT DISTINCT TO_CHAR((logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
         FROM workout_logs WHERE user_id = $1::uuid ORDER BY d DESC LIMIT 90`,
        userId,
      ).catch(() => []),
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT DISTINCT TO_CHAR(attended_date, 'YYYY-MM-DD') AS d
         FROM attendance_logs WHERE user_id = $1::uuid ORDER BY d DESC LIMIT 90`,
        userId,
      ).catch(() => []),
      memberId
        ? this.prisma.$queryRawUnsafe<any[]>(
            `SELECT DISTINCT TO_CHAR((time AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
             FROM "GymAttendanceLog" WHERE "memberId" = $1 AND (status = 'Success' OR status IS NULL)
             ORDER BY d DESC LIMIT 90`,
            memberId,
          ).catch(() => [])
        : Promise.resolve([]),
    ]);

    for (const r of [...wDates, ...attDates, ...gymAttDates]) {
      if (r?.d) dateSet.add(String(r.d));
    }

    const sortedDates = Array.from(dateSet).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
    const curStored = Number(storedStreak) || 0;
    const curWorkouts = Number(totalWorkouts) || 0;
    const updatedDate = updatedAt ? this.getAddisDateStr(0, new Date(updatedAt)) : null;

    // The chain stays alive until the most recent scheduled training day.
    let lastTrainingDay = todayIso;
    for (let i = 0; i < 7 && this.isRestWeekday(lastTrainingDay, restDays); i += 1) {
      lastTrainingDay = this.previousIsoDate(lastTrainingDay);
    }
    const aliveFrom = lastTrainingDay < yestIso ? lastTrainingDay : yestIso;

    let liveStreak = 0;
    if (sortedDates.length > 0) {
      const latest = sortedDates[0];
      if (latest >= aliveFrom) {
        let cursor = latest;
        let count = 0;
        for (let step = 0; step < 400; step += 1) {
          if (this.isRestWeekday(cursor, restDays)) {
            cursor = this.previousIsoDate(cursor);
            continue;
          }
          if (!dateSet.has(cursor)) break;
          count += 1;
          cursor = this.previousIsoDate(cursor);
        }
        if (latest === todayIso && count === 1 && curStored > 1 && curWorkouts > 1 && updatedDate && updatedDate >= yestIso) {
          liveStreak = curStored;
        } else {
          liveStreak = count;
        }
      }
    } else if (curStored > 0 && curWorkouts > 0 && updatedDate && updatedDate >= yestIso) {
      liveStreak = curStored;
    }

    if (curStored > 0 && liveStreak === 0) {
      this.prisma.$executeRawUnsafe(
        `UPDATE user_profiles SET streak = 0 WHERE user_id = $1::uuid AND streak > 0`,
        userId,
      ).catch(() => {});
    }

    return liveStreak;
  }

  async generateWorkout(contact: string) {
    return this.getTodayWorkout(contact);
  }

  async getTodayWorkout(contact: string) {
    await this.ensureWorkoutSchema();
    const appUser = await this.resolveAppUser(contact);
    if (!appUser) throw new NotFoundException('User not found');

    const [profRows, chronoLogs, latestByExLogs, todayLogSummary] = await Promise.all([
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`,
        appUser.user_id,
      ).catch(() => []),
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT exercise_name, exercise_category, weight_kg, sets_done, reps_done, duration_sec,
                calories_burned, logged_at, session_status, termination_reason, planned_sets, session_id
         FROM workout_logs WHERE user_id = $1::uuid ORDER BY logged_at DESC LIMIT 60`,
        appUser.user_id,
      ).catch(() => []),
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT DISTINCT ON (LOWER(exercise_name))
                exercise_name, exercise_category, weight_kg, sets_done, reps_done, duration_sec,
                logged_at, session_status, termination_reason, planned_sets
         FROM workout_logs
         WHERE user_id = $1::uuid AND logged_at >= NOW() - INTERVAL '90 days'
         ORDER BY LOWER(exercise_name), logged_at DESC`,
        appUser.user_id,
      ).catch(() => []),
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT COALESCE(SUM(calories_burned), 0) AS total_cals,
                COALESCE(SUM(duration_sec), 0) AS total_sec,
                COUNT(*)::int AS ex_count,
                BOOL_OR(session_status = 'terminated') AS has_terminated,
                BOOL_OR(COALESCE(session_status, 'completed') = 'completed') AS has_completed
         FROM workout_logs
         WHERE user_id = $1::uuid AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date`,
        appUser.user_id,
      ).catch(() => []),
    ]);

    const rawProfile = profRows?.[0] || {};
    const liveStreak = await this.computeLiveStreak(
      appUser.user_id,
      rawProfile.streak || 0,
      rawProfile.total_workouts || 0,
      rawProfile.updated_at || null,
      rawProfile.rest_days || [],
    );
    const profile = { ...rawProfile, streak: liveStreak };

    const addisNow = new Date(Date.now() + 3 * 3600 * 1000);
    const poolShim = createPrismaPoolShim(this.prisma);
    const adapted = await generatePersonalizedWorkoutFromDb(
      poolShim,
      profile,
      { chronologicalLogs: chronoLogs || [], latestByExercise: latestByExLogs || [] },
      addisNow,
    );

    const todayStats = todayLogSummary?.[0] || {};
    const completedToday = Number(todayStats.ex_count || 0) > 0;
    const terminatedToday = Boolean(todayStats.has_terminated && !todayStats.has_completed);

    return {
      ...adapted,
      dateKey: this.getAddisDateStr(0),
      completedToday,
      terminatedToday,
      todaySummary: completedToday
        ? {
            caloriesBurned: Math.round(Number(todayStats.total_cals) || 0),
            durationMinutes: Math.max(1, Math.round((Number(todayStats.total_sec) || 0) / 60)),
            exercisesLogged: Number(todayStats.ex_count) || 0,
            sessionStatus: terminatedToday ? 'terminated' : 'completed',
          }
        : null,
      streak: liveStreak,
    };
  }

  async logWorkout(body: any) {
    await this.ensureWorkoutSchema();
    const {
      contact,
      workoutName,
      durationMin,
      actualDurationSec,
      caloriesBurned,
      exercises = [],
      sessionStatus = 'completed',
      terminationReason = null,
    } = body || {};

    if (!contact) throw new BadRequestException('contact is required');
    const user = await this.resolveAppUser(contact);
    if (!user) throw new NotFoundException('User not found');

    const priorDatesRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT TO_CHAR((logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
       FROM workout_logs WHERE user_id = $1::uuid ORDER BY d DESC LIMIT 90`,
      user.user_id,
    ).catch(() => []);
    const priorDates = (priorDatesRows || []).map((r) => String(r.d)).filter(Boolean);
    const priorDateSet = new Set(priorDates);

    const normalizedStatus = sessionStatus === 'terminated' ? 'terminated' : 'completed';
    const loggedList = Array.isArray(exercises) && exercises.length > 0 ? exercises : [];
    const sessionId = crypto.randomUUID();

    const durSecTotal =
      actualDurationSec && Number(actualDurationSec) > 0
        ? Math.max(30, Math.round(Number(actualDurationSec)))
        : Math.max(60, Math.round((Number(durationMin) || 30) * 60));
    const perExDur = Math.max(30, Math.round(durSecTotal / Math.max(1, loggedList.length)));
    const perExCal = Math.max(5, Math.round((Number(caloriesBurned) || 60) / Math.max(1, loggedList.length)));

    for (const ex of loggedList) {
      const doneSets = Math.max(1, parseInt(ex.completedSets ?? ex.sets, 10) || 1);
      const plannedSets = Math.max(doneSets, parseInt(ex.plannedSets ?? ex.sets, 10) || doneSets);
      const exDurSec = ex.elapsedSec && Number(ex.elapsedSec) > 0 ? Math.round(Number(ex.elapsedSec)) : perExDur;

      // Keep the printed load, the numeric load and the external load separate.
      const weightText = String(ex.weight || '').trim();
      const numericWeight = Number(ex.weightKg);
      const hasNumericWeight = Number.isFinite(numericWeight) && numericWeight > 0;
      const storedWeight = hasNumericWeight ? `${numericWeight} kg` : (weightText || 'Bodyweight');
      const externalWeightKg = Number(ex.externalWeightKg) > 0 ? Number(ex.externalWeightKg) : null;
      const actualSets = (Array.isArray(ex.actualSets) ? ex.actualSets : []).map((s: any, i: number) => ({
        set: Number(s?.set) || i + 1,
        weight: String(s?.weight ?? '').slice(0, 40),
        weightKg: Number(s?.weightKg) || 0,
        externalWeightKg: Number(s?.externalWeightKg) || 0,
        reps: String(s?.reps ?? '').slice(0, 20),
      }));
      const loadDetail = {
        text: weightText || null,
        weightKg: hasNumericWeight ? numericWeight : null,
        externalWeightKg,
        actualSets,
        mode: /each hand/i.test(weightText) ? 'each_hand' : (/bodyweight/i.test(weightText) ? 'bodyweight' : 'total'),
      };

      await this.prisma.$executeRawUnsafe(
        `INSERT INTO workout_logs (
           log_id, user_id, exercise_name, exercise_category,
           sets_done, reps_done, weight_kg, duration_sec,
           calories_burned, logged_at, equipment_used, exercise_id,
           session_status, termination_reason, planned_sets, session_id,
           external_weight_kg, load_detail
         ) VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10, $11, $12, $13, $14, $15, $16::jsonb)`,
        user.user_id,
        ex.name || workoutName || 'Workout Exercise',
        ex.muscleGroup || 'General',
        doneSets,
        String(ex.reps || '10'),
        storedWeight,
        exDurSec,
        perExCal,
        ex.equipment || 'Bodyweight',
        ex.exerciseId && Number.isInteger(Number(ex.exerciseId)) ? Number(ex.exerciseId) : null,
        normalizedStatus,
        normalizedStatus === 'terminated' ? (terminationReason || 'tired') : null,
        plannedSets,
        sessionId,
        externalWeightKg,
        JSON.stringify(loadDetail),
      );
    }

    const [curProfRows, logsPostRows] = await Promise.all([
      this.prisma.$queryRawUnsafe<any[]>(`SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`, user.user_id),
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT exercise_name, exercise_category, weight_kg, sets_done, reps_done, duration_sec,
                calories_burned, logged_at, session_status, termination_reason, planned_sets, session_id
         FROM workout_logs WHERE user_id = $1::uuid ORDER BY logged_at DESC LIMIT 60`,
        user.user_id,
      ).catch(() => []),
    ]);

    const cur = curProfRows?.[0] || {};
    const prevLevel = parseInt(cur.fitness_level, 10) || 4;
    const newTotalWorkouts = (parseInt(cur.total_workouts, 10) || 0) + 1;
    const todayIso = this.getAddisDateStr(0);
    const yestIso = this.getAddisDateStr(-1);
    const loggedTodayAlready = priorDateSet.has(todayIso);
    const loggedYesterday = priorDateSet.has(yestIso);
    const curStreak = parseInt(cur.streak, 10) || 0;
    const prevUpdatedDate = cur.updated_at ? this.getAddisDateStr(0, new Date(cur.updated_at)) : null;

    const restDays = Array.isArray(cur.rest_days) ? cur.rest_days : [];
    const countChainFrom = (startIso: string) => {
      let cursor = startIso;
      let cnt = 0;
      for (let step = 0; step < 400; step += 1) {
        if (this.isRestWeekday(cursor, restDays)) {
          cursor = this.previousIsoDate(cursor);
          continue;
        }
        if (!priorDateSet.has(cursor)) break;
        cnt += 1;
        cursor = this.previousIsoDate(cursor);
      }
      return cnt;
    };

    let newStreak = 1;
    if (loggedTodayAlready) {
      newStreak = Math.max(curStreak, countChainFrom(todayIso), 1);
    } else if (loggedYesterday) {
      newStreak = Math.max(curStreak, countChainFrom(yestIso), 1) + 1;
    } else if (priorDates.length === 0 && curStreak >= 1 && prevUpdatedDate === yestIso) {
      newStreak = curStreak + 1;
    } else if (priorDates.length === 0 && curStreak >= 1 && prevUpdatedDate === todayIso) {
      newStreak = curStreak;
    }

    const bp = analyzeMemberBlueprint(cur, new Date(Date.now() + 3 * 3600 * 1000));
    const telemetry = analyzeWorkoutHistoryTelemetry(logsPostRows || [], bp, new Date(), cur.updated_at);
    const earnedLevel = computeEarnedFitnessLevel(prevLevel, newTotalWorkouts, newStreak, telemetry);

    let nextReadiness = String(cur.readiness_energy || 'normal').toLowerCase();
    if (normalizedStatus === 'terminated' && (!terminationReason || terminationReason === 'tired' || terminationReason === 'discomfort')) {
      nextReadiness = 'low';
    } else if (normalizedStatus === 'completed' && nextReadiness === 'low') {
      nextReadiness = 'normal';
    }

    await this.prisma.$executeRawUnsafe(
      `UPDATE user_profiles
       SET total_workouts = $1,
           streak = $2,
           fitness_level = $3,
           readiness_energy = $4,
           updated_at = NOW()
       WHERE user_id = $5::uuid`,
      newTotalWorkouts,
      newStreak,
      earnedLevel,
      nextReadiness,
      user.user_id,
    );

    const todayStr = this.getAddisDateStr(0);
    await this.prisma.$executeRawUnsafe(
      `INSERT INTO attendance_logs (log_id, user_id, attended_date, status)
       VALUES (gen_random_uuid(), $1::uuid, $2::date, 'present')
       ON CONFLICT (user_id, attended_date) DO NOTHING`,
      user.user_id,
      todayStr,
    ).catch(() => {});

    return {
      success: true,
      sessionId,
      sessionStatus: normalizedStatus,
      terminationReason: normalizedStatus === 'terminated' ? (terminationReason || 'tired') : null,
      streak: newStreak,
      totalWorkouts: newTotalWorkouts,
      fitnessLevel: earnedLevel,
      prevLevel,
      leveledUp: earnedLevel > prevLevel,
      readinessEnergy: nextReadiness,
      telemetry,
      message:
        normalizedStatus === 'terminated'
          ? 'Partial workout saved. Your daily streak (+1) is preserved and next session is tuned for recovery.'
          : 'Workout logged & progressive overload telemetry updated',
    };
  }

  async getHistory(contact: string) {
    await this.ensureWorkoutSchema();
    const user = await this.resolveAppUser(contact);
    if (!user) throw new NotFoundException('User not found');

    const [logsRows, profRows] = await Promise.all([
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT log_id, exercise_name, exercise_category, sets_done, reps_done, weight_kg,
                duration_sec, calories_burned, logged_at, equipment_used,
                session_status, termination_reason, planned_sets, session_id,
                external_weight_kg, load_detail
         FROM workout_logs
         WHERE user_id = $1::uuid
         ORDER BY logged_at DESC
         LIMIT 150`,
        user.user_id,
      ),
      this.prisma.$queryRawUnsafe<any[]>(`SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`, user.user_id),
    ]);

    const profile = profRows?.[0] || {};
    const liveStreak = await this.computeLiveStreak(
      user.user_id,
      profile.streak || 0,
      profile.total_workouts || 0,
      profile.updated_at || null,
      profile.rest_days || [],
    );
    const bp = analyzeMemberBlueprint(profile, new Date(Date.now() + 3 * 3600 * 1000));
    const telemetry = analyzeWorkoutHistoryTelemetry(logsRows || [], bp, new Date(), profile.updated_at);

    const sessions: any[] = [];
    const SESSION_GAP_MS = 20 * 60 * 1000;

    for (const row of logsRows || []) {
      const ts = new Date(row.logged_at).getTime();
      const sid = row.session_id ? String(row.session_id) : null;
      const last = sessions[sessions.length - 1];
      const matchesPrev =
        last &&
        ((sid && last.sessionId === sid) ||
          (!sid && !last.sessionId && Math.abs(last.anchorTs - ts) <= SESSION_GAP_MS));

      const doneSets = Math.max(1, parseInt(row.sets_done, 10) || 1);
      const plannedSets = Math.max(doneSets, parseInt(row.planned_sets, 10) || doneSets);

      const exEntry = {
        logId: row.log_id,
        name: row.exercise_name,
        muscleGroup: row.exercise_category || 'General',
        sets: doneSets,
        plannedSets,
        reps: row.reps_done || '10',
        weight: row.weight_kg || 'Bodyweight',
        externalWeightKg: row.external_weight_kg != null ? Number(row.external_weight_kg) : 0,
        actualSets: Array.isArray(row.load_detail?.actualSets) ? row.load_detail.actualSets : [],
        durationSec: row.duration_sec || 180,
        calories: row.calories_burned || 50,
        equipment: row.equipment_used || 'Gym',
        sessionStatus: row.session_status || 'completed',
      };

      if (matchesPrev) {
        last.exercises.push(exEntry);
        last.totalCalories += exEntry.calories;
        last.totalDurationSec += exEntry.durationSec;
        last.totalSets += exEntry.sets;
        last.totalPlannedSets += exEntry.plannedSets;
        if (row.session_status === 'terminated') last.sessionStatus = 'terminated';
        if (row.termination_reason && !last.terminationReason) last.terminationReason = row.termination_reason;
        last.muscles.add(exEntry.muscleGroup);
      } else {
        sessions.push({
          id: sid || `sess_${row.log_id}`,
          sessionId: sid,
          anchorTs: ts,
          loggedAt: row.logged_at,
          sessionStatus: row.session_status || 'completed',
          terminationReason: row.termination_reason || null,
          exercises: [exEntry],
          totalCalories: exEntry.calories,
          totalDurationSec: exEntry.durationSec,
          totalSets: exEntry.sets,
          totalPlannedSets: exEntry.plannedSets,
          muscles: new Set([exEntry.muscleGroup]),
        });
      }
    }

    const formatted = sessions.map((s) => {
      const mList = Array.from(s.muscles);
      const completionRate =
        s.totalPlannedSets > 0 ? Math.min(100, Math.round((s.totalSets / s.totalPlannedSets) * 100)) : 100;
      return {
        id: s.id,
        loggedAt: s.loggedAt,
        workoutName: mList.length > 0 ? `${mList.slice(0, 2).join(' & ')} Session` : 'Training Session',
        muscleGroups: mList,
        exerciseCount: s.exercises.length,
        totalDurationMin: Math.max(1, Math.round(s.totalDurationSec / 60)),
        totalCalories: s.totalCalories,
        totalSets: s.totalSets,
        totalPlannedSets: s.totalPlannedSets,
        completionRate,
        sessionStatus: s.sessionStatus,
        terminationReason: s.terminationReason,
        exercises: s.exercises,
      };
    });

    return {
      success: true,
      sessions: formatted,
      summary: {
        totalWorkouts: Math.max(profile.total_workouts || 0, formatted.length),
        totalExercises: (logsRows || []).length,
        totalMinutes: formatted.reduce((sum, s) => sum + s.totalDurationMin, 0),
        totalCalories: formatted.reduce((sum, s) => sum + s.totalCalories, 0),
        streak: liveStreak,
        fitnessLevel: computeEarnedFitnessLevel(
          profile.fitness_level || 4,
          profile.total_workouts || formatted.length,
          liveStreak,
          telemetry,
        ),
        avgCompletionPct: telemetry.avgCompletionPct,
        weeklyTonnageKg: telemetry.weeklyTonnageKg,
        avgSessionDurationMin: telemetry.avgSessionDurationMin,
      },
    };
  }
}
