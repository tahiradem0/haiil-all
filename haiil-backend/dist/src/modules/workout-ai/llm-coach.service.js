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
    async generateWorkout(userProfile, gymCapacity) {
        try {
            if (!process.env.GEMINI_API_KEY) {
                throw new Error('GEMINI_API_KEY is not configured.');
            }
            const prompt = this.buildPrompt(userProfile, gymCapacity);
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
            const generatedWorkout = JSON.parse(responseText);
            return generatedWorkout;
        }
        catch (error) {
            this.logger.error('Failed to generate workout with LLM Coach', error);
            throw error;
        }
    }
    buildPrompt(userProfile, gymCapacity) {
        const isCrowded = gymCapacity && gymCapacity >= 50;
        return `
      You are an elite, world-class personal trainer, strength coach, and sports scientist.
      I will provide you with a user's physical profile, fitness goals, and current environment.
      
      Your task is to generate a highly personalized, scientifically sound, single-day workout plan for them.
      
      User Profile:
      - Weight: ${userProfile.weight_kg || 'N/A'} kg
      - Height: ${userProfile.height_cm || 'N/A'} cm
      - Age: ${userProfile.age || 'N/A'} years
      - Primary Goal: ${userProfile.goal || 'General Fitness'}
      - Custom Split / Preference: ${userProfile.custom_split || 'Full Body'}
      
      Context:
      - Current Gym Capacity: ${gymCapacity !== undefined ? gymCapacity + ' people' : 'Unknown'}
      - The gym is currently ${isCrowded ? 'CROWDED. Avoid prescribing workouts that require hoarding multiple machines or barbells at the same time.' : 'NOT crowded. You have full flexibility.'}
      
      Instructions:
      1. Choose a focus for today's workout based on their 'Custom Split' (e.g. if they want Push, give them Push).
      2. Select 4 to 7 highly effective exercises.
      3. For each exercise, provide exact sets, reps (e.g., "8-10"), weight recommendation (e.g., "Bodyweight", "Moderate", "Heavy", or specific kg based on their weight/goal), and rest time in seconds (e.g., 60, 90, 120).
      4. Provide 1-2 alternative exercises for each primary exercise using different equipment in case their primary equipment is taken.
      5. The output MUST be exactly a JSON object in this format (and absolutely nothing else):

      {
        "name": "Catchy Workout Name (e.g. Upper Body Power)",
        "duration": 45, // Total estimated minutes
        "calories": 400, // Estimated burned calories
        "difficulty": "Beginner | Intermediate | Advanced",
        "muscleGroups": ["Chest", "Back", "Shoulders"],
        "exercises": [
          {
            "name": "Barbell Bench Press",
            "sets": 4,
            "reps": "8-10",
            "weight": "Moderate (60-70% 1RM)",
            "restSeconds": 90,
            "muscleGroup": "Chest",
            "description": "Lie flat on bench. Lower bar to mid-chest with control. Press up explosively.",
            "equipment": "Barbell",
            "emoji": "🏋️",
            "gifUrl": "https://exercisedb.p.rapidapi.com/image/0025?rapidapi-key=6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa", // Use any realistic placeholder URL if exact match isn't known
            "alternatives": [
              { "name": "Dumbbell Press", "equipment": "Dumbbells", "gifUrl": "placeholder_url" }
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