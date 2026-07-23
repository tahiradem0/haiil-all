import { Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

export class LlmChefService {
  private static readonly logger = new Logger(LlmChefService.name);
  private static ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  /**
   * Generates a cohesive recipe based on the provided raw ingredients and macros.
   * Forces the LLM to return a strict JSON response.
   */
  static async generateRecipe(ingredients: any[], macros: any): Promise<{ title: string, description: string, instructions: any }> {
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
      if (!responseText) throw new Error('Empty response from Gemini');
      
      return JSON.parse(responseText);

    } catch (error) {
      LlmChefService.logger.error('Failed to generate recipe with LLM Chef', error);
      // Fallback to a basic string combination if the LLM fails
      return LlmChefService.fallbackRecipe(ingredients);
    }
  }

  private static buildPrompt(ingredients: any[], macros: any): string {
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

  private static fallbackRecipe(ingredients: any[]) {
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
