"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const prisma_service_1 = require("./src/prisma.service");
const exercise_db_service_1 = require("./src/modules/workout-ai/exercise-db.service");
async function run() {
    const prisma = new prisma_service_1.PrismaService();
    const dbService = new exercise_db_service_1.ExerciseDbService();
    const exercises = await prisma.workoutExercise.findMany({
        where: { gifUrl: '' }
    });
    console.log(`Found ${exercises.length} exercises missing GIFs.`);
    for (const ex of exercises) {
        const resolved = await dbService.resolveExercise(ex.name, ex.muscleGroup);
        if (resolved?.gifUrl) {
            await prisma.workoutExercise.update({
                where: { id: ex.id },
                data: { gifUrl: resolved.gifUrl }
            });
            console.log(`Updated ${ex.name} -> ${resolved.gifUrl}`);
        }
    }
    const alternatives = await prisma.workoutAlternative.findMany({
        where: { gifUrl: '' },
        include: { workoutExercise: true }
    });
    console.log(`Found ${alternatives.length} alternatives missing GIFs.`);
    for (const alt of alternatives) {
        const resolved = await dbService.resolveExercise(alt.name, alt.workoutExercise.muscleGroup);
        if (resolved?.gifUrl) {
            await prisma.workoutAlternative.update({
                where: { id: alt.id },
                data: { gifUrl: resolved.gifUrl }
            });
            console.log(`Updated Alternative ${alt.name} -> ${resolved.gifUrl}`);
        }
    }
    console.log('Done!');
}
run();
//# sourceMappingURL=fix-db-gifs.js.map