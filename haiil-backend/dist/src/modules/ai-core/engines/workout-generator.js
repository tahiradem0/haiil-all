"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutGenerator = void 0;
class WorkoutGenerator {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async generateDailyWorkout(userId) {
        const userProfile = await this.prisma.user_profiles.findUnique({
            where: { user_id: userId },
        });
        if (!userProfile)
            throw new Error('User profile not found');
        const gymMember = await this.prisma.gymMember.findFirst({
            where: { appUserId: userId }
        });
        let availableGymEquipmentNames = [];
        let recentOccupiedExerciseIds = [];
        if (gymMember) {
            const gymEquipments = await this.prisma.gymEquipment.findMany({
                where: { gymId: gymMember.gymId, status: 'active' }
            });
            availableGymEquipmentNames = gymEquipments.map(e => e.name.toLowerCase());
            const otherMembers = await this.prisma.gymMember.findMany({
                where: { gymId: gymMember.gymId, appUserId: { not: userId } }
            });
            const otherAppUserIds = otherMembers.map(m => m.appUserId).filter(id => id !== null);
            const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
            const recentPlans = await this.prisma.user_ai_plans.findMany({
                where: {
                    user_id: { in: otherAppUserIds },
                    created_at: { gte: twoHoursAgo }
                }
            });
            for (const plan of recentPlans) {
                const data = plan.plan_data;
                if (data?.workout?.exercises) {
                    for (const ex of data.workout.exercises) {
                        recentOccupiedExerciseIds.push(ex.exerciseId);
                    }
                }
            }
        }
        const allExercises = await this.prisma.exercises.findMany();
        let filteredExercises = allExercises.filter(ex => {
            const diff = ex.difficulty_level || 5;
            const userFitness = userProfile.fitness_level || 5;
            if (diff > userFitness + 2)
                return false;
            if (userProfile.injuries && userProfile.injuries.length > 0) {
                if (ex.injury_risk === 'High')
                    return false;
            }
            if (gymMember && ex.equipment_required) {
                const reqEq = ex.equipment_required;
                if (reqEq && Array.isArray(reqEq) && reqEq.length > 0) {
                    const hasRequired = reqEq.some(req => availableGymEquipmentNames.some(gymEq => gymEq.includes(req.toLowerCase()) || req.toLowerCase().includes(gymEq)));
                    if (!hasRequired && !reqEq.includes('Bodyweight')) {
                        return false;
                    }
                }
            }
            if (recentOccupiedExerciseIds.includes(ex.exercise_id)) {
                return false;
            }
            return true;
        });
        if (filteredExercises.length < 5) {
            filteredExercises = allExercises;
        }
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
exports.WorkoutGenerator = WorkoutGenerator;
//# sourceMappingURL=workout-generator.js.map