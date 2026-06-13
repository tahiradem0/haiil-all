import { PrismaService } from '../../../prisma.service';

export class WorkoutGenerator {
  constructor(private prisma: PrismaService) {}

  async generateDailyWorkout(userId: string) {
    // 1. Fetch user profile and state
    const userProfile = await this.prisma.user_profiles.findUnique({
      where: { user_id: userId },
    });
    if (!userProfile) throw new Error('User profile not found');

    // 2. Fetch User's Gym & Available Equipment
    const gymMember = await this.prisma.gymMember.findFirst({
      where: { appUserId: userId }
    });

    let availableGymEquipmentNames: string[] = [];
    let recentOccupiedExerciseIds: number[] = [];

    if (gymMember) {
      // Get all equipment in this gym
      const gymEquipments = await this.prisma.gymEquipment.findMany({
        where: { gymId: gymMember.gymId, status: 'active' }
      });
      availableGymEquipmentNames = gymEquipments.map(e => e.name.toLowerCase());

      // 3. Collision Avoidance (Avoid machines suggested to other members in the last 2 hours)
      // First, get other members of this gym
      const otherMembers = await this.prisma.gymMember.findMany({
        where: { gymId: gymMember.gymId, appUserId: { not: userId } }
      });
      const otherAppUserIds = otherMembers.map(m => m.appUserId as string).filter(id => id !== null);

      // Find their recent AI plans
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const recentPlans = await this.prisma.user_ai_plans.findMany({
        where: {
          user_id: { in: otherAppUserIds },
          created_at: { gte: twoHoursAgo }
        }
      });

      // Extract exercise IDs that are currently "occupied" in other people's plans
      for (const plan of recentPlans) {
        const data: any = plan.plan_data;
        if (data?.workout?.exercises) {
          for (const ex of data.workout.exercises) {
            recentOccupiedExerciseIds.push(ex.exerciseId);
          }
        }
      }
    }

    // 4. Fetch all active exercises (filter out injured ones at DB level if possible, or in memory)
    const allExercises = await this.prisma.exercises.findMany();

    // 5. In-memory deep filtering
    let filteredExercises = allExercises.filter(ex => {
      // Rule A: Difficulty Level
      const diff = ex.difficulty_level || 5;
      const userFitness = userProfile.fitness_level || 5;
      if (diff > userFitness + 2) return false;

      // Rule B: Injuries
      // If user has injuries, avoid "High" injury risk exercises
      if (userProfile.injuries && userProfile.injuries.length > 0) {
        if (ex.injury_risk === 'High') return false;
      }

      // Rule C: Equipment Access
      if (gymMember && ex.equipment_required) {
        const reqEq = ex.equipment_required as string[];
        if (reqEq && Array.isArray(reqEq) && reqEq.length > 0) {
          // If the exercise requires equipment, check if the gym has it
          const hasRequired = reqEq.some(req => availableGymEquipmentNames.some(gymEq => gymEq.includes(req.toLowerCase()) || req.toLowerCase().includes(gymEq)));
          // If gym doesn't have it, and it's not bodyweight, filter it out
          if (!hasRequired && !reqEq.includes('Bodyweight')) {
             return false;
          }
        }
      }

      // Rule D: Machine Collision Avoidance
      if (recentOccupiedExerciseIds.includes(ex.exercise_id)) {
        return false; // Skip this exercise, someone else is likely using the machine!
      }

      return true;
    });

    // If filtering was too strict, fallback to all exercises to avoid empty plans
    if (filteredExercises.length < 5) {
      filteredExercises = allExercises;
    }

    // 6. Score and sort exercises
    const selectedExercises = filteredExercises.slice(0, 5).map((ex) => {
      return {
        exerciseId: ex.exercise_id,
        name: ex.name,
        sets: 3,
        reps: userProfile.goal === 'strength' ? 5 : 10,
        targetWeight: 'Calculate based on history',
        notes: 'AI Generated - Optimized for Gym Availability',
      };
    });

    return {
      workoutId: `w_ai_${Date.now()}`,
      title: `AI Generated ${userProfile.goal} Workout`,
      focus: userProfile.goal,
      exercises: selectedExercises,
    };
  }
}
