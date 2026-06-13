import { PrismaService } from '../../../prisma.service';
export declare class WorkoutGenerator {
    private prisma;
    constructor(prisma: PrismaService);
    generateDailyWorkout(userId: string): Promise<{
        workoutId: string;
        title: string;
        focus: string | null;
        exercises: {
            exerciseId: number;
            name: string;
            sets: number;
            reps: number;
            targetWeight: string;
            notes: string;
        }[];
    }>;
}
