interface ExerciseDbEntry {
    id: string;
    name: string;
    bodyPart: string;
    target: string;
    equipment: string;
    gifUrl: string;
    secondaryMuscles: string[];
    instructions: string[];
}
export declare class ExerciseDbService {
    private readonly logger;
    private cache;
    private readonly headers;
    getExercisesByBodyPart(bodyPart: string): Promise<ExerciseDbEntry[]>;
    findExerciseByName(name: string): Promise<ExerciseDbEntry | null>;
    static mapMuscleGroupToBodyPart(muscleGroup: string): string;
    prefetchForMuscleGroups(muscleGroups: string[]): Promise<void>;
    resolveExercise(exerciseName: string, muscleGroup: string): Promise<{
        gifUrl: string;
        id: string;
    } | null>;
}
export {};
