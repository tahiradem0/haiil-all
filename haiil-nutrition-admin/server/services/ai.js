const { GoogleGenAI } = require('@google/genai');
require('dotenv').config({ path: '../.env' }); // Ensure .env is loaded

// Initialize the Google Gen AI client
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.replace(/['"]/g, '') }) : null;

/**
 * Generates health goal scores and quality metrics based on a food's macros/micros.
 */
async function generateFoodScores(foodData) {
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');

    const prompt = `
You are an expert AI Nutritionist. Analyze the following food item and provide a JSON response scoring it for various health goals and quality metrics.

Food Name: ${foodData.name}
Type: ${foodData.food_type}
Calories: ${foodData.macronutrients?.calories_kcal || 0} kcal
Protein: ${foodData.macronutrients?.protein_g || 0} g
Carbs: ${foodData.macronutrients?.carbs_g || 0} g
Fat: ${foodData.macronutrients?.fat_g || 0} g
Fiber: ${foodData.macronutrients?.fiber_g || 0} g
Sugar: ${foodData.macronutrients?.sugar_g || 0} g

Output ONLY a raw JSON object with the following structure (do NOT wrap it in markdown code blocks like \`\`\`json):
{
    "goal_scores": {
        "fat_loss_score": <number between 0.0 and 1.0>,
        "muscle_gain_score": <number between 0.0 and 1.0>,
        "endurance_score": <number between 0.0 and 1.0>,
        "heart_health_score": <number between 0.0 and 1.0>,
        "diabetes_score": <number between 0.0 and 1.0>
    },
    "quality_metrics": {
        "glycemic_index": <number between 0 and 100>,
        "glycemic_load": <number between 0 and 100>,
        "satiety_score": <number between 0.0 and 1.0>,
        "inflammation_score": <number between -1.0 (anti) and 1.0 (pro)>,
        "nutrient_density_score": <number between 0.0 and 1.0>,
        "protein_quality_score": <number between 0.0 and 1.0>
    }
}
`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { temperature: 0.2 }
    });

    try {
        let text = response.text;
        // Clean up potential markdown formatting
        if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
        else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
        
        return JSON.parse(text);
    } catch (err) {
        throw new Error('Failed to parse AI response: ' + err.message + '. Raw: ' + response.text);
    }
}

/**
 * Suggests a combination of foods based on a user prompt and available foods.
 */
async function generateCombo(promptStr, availableFoods) {
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');

    const foodListStr = availableFoods.map(f => 
        `ID: ${f.food_id}, Name: ${f.name}, Calories: ${f.calories_kcal || 0}, Protein: ${f.protein_g || 0}g`
    ).join('\n');

    const prompt = `
You are an expert AI Nutritionist. Create a meal combo from the provided list of available foods that best satisfies the user's request.

User Request: "${promptStr}"

Available Foods:
${foodListStr}

Select 2 to 5 foods that make a great meal matching the user's request.
Output ONLY a raw JSON object with the following structure (do NOT wrap it in markdown code blocks like \`\`\`json):
{
    "combo_name": "A creative, appetizing name for the meal",
    "description": "A short explanation of why these foods fit the request",
    "food_ids": ["uuid-1", "uuid-2", ...]
}
`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { temperature: 0.5 }
    });

    try {
        let text = response.text;
        if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
        else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
        
        return JSON.parse(text);
    } catch (err) {
        throw new Error('Failed to parse AI response: ' + err.message + '. Raw: ' + response.text);
    }
}

/**
 * Reviews a batch of mathematically generated daily plans, optimizing food pairings and returning chef notes.
 */
async function reviewAndRefineMultiDayPlan(mathPlans, userProfile) {
    if (!ai) return mathPlans; // Fallback to pure math

    const prompt = `
You are an expert AI Nutritionist and Culinary Chef. I have generated a mathematically perfect ${mathPlans.length}-day meal plan for a user.
User Profile: Goal=${userProfile.goal}, Diet=${userProfile.dietary_preference}, Fitness Level=${userProfile.fitness_level}.

Here is the raw math plan (JSON):
${JSON.stringify(mathPlans, null, 2)}

Your job:
1. Review the meals. If some foods don't pair well culturally or culinarily, you can swap the food_id with another appropriate food_id IF you know it exists, otherwise keep it.
2. Provide a short "chef_notes" string for each day explaining the flavor profile or giving a quick cooking tip.
3. You MUST return a JSON array exactly matching the input length. 
4. DO NOT drastically alter the calories or macros. 

Output ONLY a raw JSON array of objects with the structure:
[
  {
    "date": "YYYY-MM-DD",
    "ai_chef_notes": "Your quick tip here",
    "meals": [
      // array of meal items matching the input structure, with any slight tweaks
    ]
  }
]
`;

    try {
        const aiCall = ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { temperature: 0.3 }
        });

        // Fast 2.5-second timeout to prevent connection starvation and client disconnects
        const timeout = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('AI generation timed out (2.5s limit)')), 2500)
        );

        const response = await Promise.race([aiCall, timeout]);

        let text = response.text;
        if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
        else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
        
        return JSON.parse(text);
    } catch (err) {
        console.warn("AI Review note (fallback to math):", err.message);
        return mathPlans; // Fallback to pure math if AI fails/rate limits
    }
}

module.exports = {
    generateFoodScores,
    generateCombo,
    reviewAndRefineMultiDayPlan
};
