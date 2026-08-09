"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var LlmCoachService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LlmCoachService = void 0;
const common_1 = require("@nestjs/common");
const genai_1 = require("@google/genai");
let LlmCoachService = LlmCoachService_1 = class LlmCoachService {
    logger = new common_1.Logger(LlmCoachService_1.name);
    ai = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    async generateWorkout(context) {
        if (!process.env.GEMINI_API_KEY) {
            throw new Error('GEMINI_API_KEY is not configured.');
        }
        const prompt = this.buildPrompt(context);
        const response = await this.ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                temperature: 0.7,
            }
        });
        const responseText = response.text;
        if (!responseText)
            throw new Error('Empty response from Gemini');
        return JSON.parse(responseText);
    }
    buildPrompt(context) {
        const { userProfile, todayMuscleGroups, dayOfWeek, gymCapacity, workoutHistory } = context;
        const isCrowded = gymCapacity !== undefined && gymCapacity >= 50;
        let historyBlock = 'No previous workout history available. This is their first session — start conservatively.';
        if (workoutHistory.length > 0) {
            historyBlock = `Previous workout sessions (most recent first):\n`;
            for (const session of workoutHistory.slice(0, 5)) {
                historyBlock += `\n--- ${session.name} (${new Date(session.date).toLocaleDateString()}) ---\n`;
                for (const ex of session.exercises || []) {
                    historyBlock += `  • ${ex.name}: ${ex.sets} sets × ${ex.reps} reps @ ${ex.weight}\n`;
                }
            }
            historyBlock += `\nIMPORTANT: Apply progressive overload. For exercises they've done before, increase weight by 2-5%, increase reps by 1-2, or add 1 set compared to their most recent session. Never decrease difficulty unless the user is clearly at their limit.`;
        }
        const weightKg = userProfile.weight_kg || 70;
        const goal = (userProfile.goal || 'General Fitness').toLowerCase();
        let weightGuidance = '';
        if (goal.includes('muscle') || goal.includes('bulk') || goal.includes('hypertrophy')) {
            weightGuidance = 'Recommend moderate-to-heavy weights (65-85% 1RM). Format as specific kg values based on user body weight.';
        }
        else if (goal.includes('strength') || goal.includes('power')) {
            weightGuidance = 'Recommend heavy weights (80-95% 1RM). Format as specific kg values. Lower rep ranges (3-6).';
        }
        else if (goal.includes('loss') || goal.includes('cut') || goal.includes('lean')) {
            weightGuidance = 'Recommend moderate weights (50-70% 1RM) with higher reps (12-20) and shorter rest. Format as specific kg values.';
        }
        else {
            weightGuidance = 'Recommend moderate weights appropriate for general fitness. Format as specific kg values.';
        }
        return `
You are an elite, world-class personal trainer, certified strength coach (CSCS), and sports scientist with 20 years of experience coaching professional athletes.

TODAY IS: ${dayOfWeek}
TODAY'S FOCUS MUSCLE GROUPS: ${todayMuscleGroups.join(', ')}

## USER PROFILE
- Body Weight: ${weightKg} kg
- Height: ${userProfile.height_cm || 'Unknown'} cm
- Age: ${userProfile.age || 'Unknown'} years
- Primary Goal: ${userProfile.goal || 'General Fitness'}

## GYM ENVIRONMENT
- Current people in gym: ${gymCapacity !== undefined ? gymCapacity : 'Unknown'}
- ${isCrowded ? 'The gym is CROWDED. Prioritize exercises using dumbbells, cables, and bodyweight. Avoid exercises requiring barbells or squat racks that may be occupied.' : 'The gym is not crowded. Full equipment access.'}

## WORKOUT HISTORY & PROGRESSIVE OVERLOAD
${historyBlock}

## WEIGHT GUIDANCE
${weightGuidance}
- CRITICAL: Always specify weights as exact kg values (e.g., "40 kg", "25 kg", "Bodyweight"). NEVER use vague terms like "Moderate" or "60-70% 1RM". The user needs specific numbers.

## RULES
1. Select exactly 5-7 exercises targeting: ${todayMuscleGroups.join(', ')}
2. Structure the workout with compound movements first, isolation exercises last.
3. For each exercise, provide 1-2 alternative exercises that use DIFFERENT equipment (e.g., if primary uses barbell, alternative should use dumbbells or cables).
4. Do NOT include any GIF URLs or image URLs — those will be resolved separately.
5. Provide a catchy, motivating workout name.
6. Use realistic emoji for each exercise (e.g., 🏋️ for pressing, 🤸 for bodyweight, 💪 for curls, 🦵 for legs).

## OUTPUT FORMAT
Return EXACTLY this JSON structure:
{
  "name": "Catchy Workout Name",
  "duration": 50,
  "calories": 400,
  "difficulty": "Intermediate",
  "muscleGroups": ["Chest", "Triceps"],
  "exercises": [
    {
      "name": "Barbell Bench Press",
      "sets": 4,
      "reps": "8-10",
      "weight": "70 kg",
      "restSeconds": 90,
      "muscleGroup": "Chest",
      "description": "Detailed form instructions for the exercise.",
      "equipment": "Barbell",
      "emoji": "🏋️",
      "alternatives": [
        { "name": "Dumbbell Chest Press", "equipment": "Dumbbells" },
        { "name": "Push-Ups", "equipment": "Bodyweight" }
      ]
    }
  ]
}
`;
    }
};
exports.LlmCoachService = LlmCoachService;
exports.LlmCoachService = LlmCoachService = LlmCoachService_1 = __decorate([
    (0, common_1.Injectable)()
], LlmCoachService);
//# sourceMappingURL=llm-coach.service.js.map