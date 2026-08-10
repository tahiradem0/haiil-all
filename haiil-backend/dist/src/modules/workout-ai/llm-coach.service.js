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
        const { userProfile, todayMuscleGroups, dayOfWeek, gymCapacity, workoutHistory, availableExercises, alternativesMap, validCategories } = context;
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
        const exerciseListBlock = availableExercises.map(e => {
            const alts = alternativesMap[e.name];
            const altsStr = alts && alts.length > 0
                ? `\n    Alternatives: ${alts.map(a => `${a.name} (${a.equipment})`).join(', ')}`
                : '\n    Alternatives: none configured';
            return `- ${e.name} (Emoji: ${e.icon || '🏋️'}, Category: ${e.category_name || 'Unknown'}, Muscles: ${e.primary_muscles?.join(', ')}, Equipment: ${e.equipment_required?.join(', ')})\n    Description: "${e.description || 'Focus on form and mind-muscle connection.'}"${altsStr}`;
        }).join('\n\n');
        return `
You are an elite, world-class personal trainer, certified strength coach (CSCS), and sports scientist with 20 years of experience coaching professional athletes.

TODAY IS: ${dayOfWeek}
TODAY'S FOCUS MUSCLE GROUPS: ${todayMuscleGroups.join(', ')}

## VALID MUSCLE GROUP CATEGORIES
You MUST ONLY use one of these exact category names for the "muscleGroup" field: ${validCategories.join(', ')}
Do NOT invent sub-categories like "Chest (Upper)" or "Biceps (Long Head)". Use only the exact names above.

## AVAILABLE EXERCISES (CRITICAL)
You MUST ONLY select exercises and alternatives from the following exact list. Do not invent any exercises. Use their EXACT names, EXACT emojis, EXACT descriptions, and EXACT alternatives from this list:
${exerciseListBlock}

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
3. CRITICAL: You must ONLY select exercises from the "AVAILABLE EXERCISES" list above. Use the exact name exactly as it appears.
4. CRITICAL: For alternatives, you MUST use the exact alternatives listed under each exercise above. Do NOT invent new alternatives.
5. CRITICAL: For the "muscleGroup" field, you MUST use one of the VALID MUSCLE GROUP CATEGORIES listed above. Do NOT use sub-categories.
6. CRITICAL: For the "emoji" field, you MUST use the exact emoji specified in the available exercises list.
7. CRITICAL: For the "description" field, you MUST use the exact Description string provided for that exercise in the list above. Do not rewrite it or invent your own form cues.
8. Do NOT include any GIF URLs or image URLs — those will be resolved separately.
9. Provide a catchy, motivating workout name.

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
        { "name": "Dumbbell Bench Press", "equipment": "Dumbbells" },
        { "name": "Push-Up", "equipment": "Bodyweight" }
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