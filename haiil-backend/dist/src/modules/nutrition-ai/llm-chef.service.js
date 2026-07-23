"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LlmChefService = void 0;
const common_1 = require("@nestjs/common");
const genai_1 = require("@google/genai");
class LlmChefService {
    static logger = new common_1.Logger(LlmChefService.name);
    static ai = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    static async generateRecipe(ingredients, macros) {
        try {
            if (!process.env.GEMINI_API_KEY) {
                LlmChefService.logger.warn('GEMINI_API_KEY is missing. Falling back to simple combination.');
                return LlmChefService.fallbackRecipe(ingredients);
            }
            const prompt = LlmChefService.buildPrompt(ingredients, macros);
            const response = await LlmChefService.ai.models.generateContent({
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
        catch (error) {
            LlmChefService.logger.error('Failed to generate recipe with LLM Chef', error);
            return LlmChefService.fallbackRecipe(ingredients);
        }
    }
    static buildPrompt(ingredients, macros) {
        const ingredientList = ingredients.map(i => `${i.portion_size}g of ${i.food_name}`).join(', ');
        return `
      You are an elite, world-class chef and a precise sports nutritionist.
      I will give you a list of raw ingredients and their exact portion sizes.
      
      Your task is to invent a delicious, cohesive, and culturally appropriate recipe using ONLY these exact ingredients.
      Do NOT add any other ingredients that have caloric value (you may assume basic salt, pepper, and water are available).
      
      Ingredients provided:
      ${ingredientList}
      
      Total Meal Macros:
      Calories: ${macros.calories_kcal} kcal
      Protein: ${macros.protein_g}g
      Carbs: ${macros.carbs_g}g
      Fat: ${macros.fat_g}g
      
      Output exactly a JSON object in this format (and nothing else):
      {
        "title": "A catchy, delicious-sounding name for this meal",
        "description": "A 1-2 sentence mouth-watering description",
        "instructions": [
          "Step 1: description",
          "Step 2: description",
          "Step 3: description"
        ]
      }
    `;
    }
    static fallbackRecipe(ingredients) {
        const mainIngredient = ingredients[0]?.food_name || 'Meal';
        return {
            title: `${mainIngredient} Bowl`,
            description: `A nutrient-dense combination of ${ingredients.map(i => i.food_name).join(', ')}.`,
            instructions: [
                "Prepare all ingredients according to standard cooking methods.",
                "Combine ingredients in a bowl.",
                "Serve fresh and enjoy."
            ]
        };
    }
}
exports.LlmChefService = LlmChefService;
//# sourceMappingURL=llm-chef.service.js.map