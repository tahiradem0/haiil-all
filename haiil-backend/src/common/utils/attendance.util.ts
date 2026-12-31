/**
 * Attendance helpers shared by Gym OS manual check-in and Smart Door QR scans.
 *
 * A member is checked in when they have ONE successful GymAttendanceLog for
 * the current Addis Ababa calendar day, regardless of which method created it.
 * The old `GymMember.isCheckedIn` flag is kept in sync for capacity widgets but
 * is never the source of truth (it used to survive across days).
 */

export const ADDIS_TIME_ZONE = 'Africa/Addis_Ababa';

export function addisDateStr(offsetDays = 0, baseDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ADDIS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(baseDate);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const d = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

/** UTC instants that bound an Addis calendar day. */
export function addisDayRange(offsetDays = 0, baseDate: Date = new Date()): { start: Date; end: Date } {
  const day = addisDateStr(offsetDays, baseDate);
  const start = new Date(`${day}T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export function addisTimeLabel(value: Date | string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: ADDIS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
}

export function addisDateLabel(value: Date | string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ADDIS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

export const CHECKOUT_STATUS = 'Check-out';

function isSuccessLog(log: any): boolean {
  return log?.status === 'Success';
}

/** All attendance rows for one member on an Addis day, oldest first. */
export async function getTodayMemberLogs(
  prisma: any,
  memberId: string,
  baseDate: Date = new Date(),
): Promise<any[]> {
  const { start, end } = addisDayRange(0, baseDate);
  return prisma.gymAttendanceLog.findMany({
    where: { memberId, time: { gte: start, lt: end } },
    orderBy: { time: 'asc' },
  });
}

/**
 * Today's state for one member. The member is inside when the newest row of
 * the day is a successful check-in; a later check-out row closes the visit.
 * The check-in row is never deleted, so attendance and streak stay counted.
 */
export async function getTodayMemberState(
  prisma: any,
  memberId: string,
  baseDate: Date = new Date(),
): Promise<{ checkIn: any | null; checkedIn: boolean; lastCheckOut: any | null }> {
  const logs = await getTodayMemberLogs(prisma, memberId, baseDate);
  const checkIn = logs.find(isSuccessLog) || null;
  const newest = logs[logs.length - 1] || null;
  const lastCheckOut = [...logs].reverse().find((log) => log.status === CHECKOUT_STATUS) || null;
  return { checkIn, checkedIn: Boolean(newest && isSuccessLog(newest)), lastCheckOut };
}

export async function findTodayCheckIn(
  prisma: any,
  memberId: string,
  baseDate: Date = new Date(),
): Promise<any | null> {
  const { start, end } = addisDayRange(0, baseDate);
  return prisma.gymAttendanceLog.findFirst({
    where: {
      memberId,
      status: 'Success',
      time: { gte: start, lt: end },
    },
    orderBy: { time: 'asc' },
  });
}

export async function getTodayCheckedInMemberIds(
  prisma: any,
  gymId: string,
  baseDate: Date = new Date(),
): Promise<Set<string>> {
  const { start, end } = addisDayRange(0, baseDate);
  const rows = await prisma.gymAttendanceLog.findMany({
    where: { gymId, time: { gte: start, lt: end } },
    select: { memberId: true, status: true, time: true },
    orderBy: { time: 'asc' },
  });
  // A member who checked out later in the day is no longer inside.
  const newestStatus = new Map<string, string>();
  for (const row of rows) newestStatus.set(row.memberId, row.status);
  return new Set(
    Array.from(newestStatus.entries())
      .filter(([, status]) => status === 'Success')
      .map(([memberId]) => memberId),
  );
}

/**
 * Records a check-in from either method. Idempotent per member per Addis day:
 * a second scan/click updates nothing except (optionally) the method label and
 * the member's live flag, so the Entry Log never shows duplicates.
 */
export async function recordGymCheckIn(
  prisma: any,
  memberId: string,
  gymId: string,
  method: string,
  baseDate: Date = new Date(),
): Promise<{ created: boolean; alreadyCheckedIn: boolean; method: string; log: any; time: Date }> {
  const state = await getTodayMemberState(prisma, memberId, baseDate);
  const existing = state.checkIn;
  const now = baseDate instanceof Date ? baseDate : new Date(baseDate);
  let log = existing;
  let created = false;

  // No check-in yet, or the member already checked out and came back: open a
  // new successful row. An open visit only gets its method label extended.
  if (!existing || !state.checkedIn) {
    log = await prisma.gymAttendanceLog.create({
      data: { memberId, gymId, status: 'Success', method, time: now },
    });
    created = true;
  } else if (existing.method !== method && !String(existing.method).includes(method)) {
    log = await prisma.gymAttendanceLog.update({
      where: { id: existing.id },
      data: { method: `${existing.method} + ${method}` },
    });
  }

  await prisma.gymMember.update({
    where: { id: memberId },
    data: { isCheckedIn: true, lastCheckIn: now },
  });

  return {
    created,
    alreadyCheckedIn: !created,
    method: log?.method || method,
    log,
    time: log?.time || now,
  };
}

/**
 * Manual check-out. Adds a check-out row and clears the live flag. The day's
 * check-in row stays, so the member keeps today's attendance and streak.
 */
export async function recordGymCheckOut(
  prisma: any,
  memberId: string,
  gymId: string,
  method = 'Manual Check-out',
  baseDate: Date = new Date(),
): Promise<{
  checkedOut: boolean;
  reason: 'checked-out' | 'no-check-in' | 'already-checked-out';
  time: Date | null;
  checkInTime: Date | null;
}> {
  const state = await getTodayMemberState(prisma, memberId, baseDate);
  if (!state.checkIn) {
    return { checkedOut: false, reason: 'no-check-in', time: null, checkInTime: null };
  }
  if (!state.checkedIn) {
    return {
      checkedOut: false,
      reason: 'already-checked-out',
      time: state.lastCheckOut?.time || null,
      checkInTime: state.checkIn.time || null,
    };
  }

  const now = baseDate instanceof Date ? baseDate : new Date(baseDate);
  const log = await prisma.gymAttendanceLog.create({
    data: { memberId, gymId, status: CHECKOUT_STATUS, method, time: now },
  });
  await prisma.gymMember.update({
    where: { id: memberId },
    data: { isCheckedIn: false },
  });

  return {
    checkedOut: true,
    reason: 'checked-out',
    time: log?.time || now,
    checkInTime: state.checkIn.time || null,
  };
}

/** Clears all members' live flags at the start of a new Addis day. */
export async function resetStaleCheckIns(prisma: any, baseDate: Date = new Date()): Promise<number> {
  const { start } = addisDayRange(0, baseDate);
  const result = await prisma.gymMember.updateMany({
    where: { isCheckedIn: true, lastCheckIn: { lt: start } },
    data: { isCheckedIn: false },
  });
  return result.count;
}
