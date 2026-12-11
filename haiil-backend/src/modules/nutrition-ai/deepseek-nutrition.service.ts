// src/modules/nutrition-ai/deepseek-nutrition.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { getMaxPortions } from './meal-generator.service';

export interface DeepSeekMealItem {
  foodId: string;
  quantity: number;
  reason?: string;
}

export interface DeepSeekMeal {
  mealType: string;
  items: DeepSeekMealItem[];
  reason?: string;
}

export interface DeepSeekDay {
  dayIndex: number;
  meals: DeepSeekMeal[];
}

export interface DeepSeekPlan {
  days: DeepSeekDay[];
}

export interface DeepSeekPlanInput {
  dayCount: number;
  mealSplits: Array<{ mealType: string; calories: number; protein: number; carbs: number; fat: number }>;
  dailyTargets: any;
  userProfile: any;
  recentFoodIds: string[];
  eligibleByMeal: Record<string, any[]>;
  allFoods: any[];
}

export interface DeepSeekSwapInput {
  mealPeriod: string;
  originalName: string;
  goal: string;
  budget: string;
  restrictions: string[];
  currentSickness: string[];
  candidates: any[];
}

export interface DeepSeekSwapResult {
  orderedIds: string[];
  reason?: string;
}

/**
 * Stage 2 of the Hybrid Nutrition architecture.
 *
 * DeepSeek only chooses WHICH already-approved foods to combine and in what
 * portion. It never supplies calories, macros, prices, or new food IDs. Those
 * all come from our database and are re-derived in Stage 3 (calibrateItems).
 */
@Injectable()
export class DeepSeekNutritionService {
  private readonly logger = new Logger(DeepSeekNutritionService.name);
  private readonly apiKey = String(process.env.DEEPSEEK_API_KEY || '').trim();
  private readonly apiUrl = String(
    process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/chat/completions',
  ).trim();
  private readonly model = String(process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
  private readonly timeoutMs = Number(process.env.DEEPSEEK_TIMEOUT_MS || 25000);

  static isConfigured(): boolean {
    return Boolean(String(process.env.DEEPSEEK_API_KEY || '').trim());
  }

  /** Compact candidate payload — only fields the model is allowed to reason over. */
  static buildShortlist(foods: any[], limit = 42): any[] {
    return (foods || []).slice(0, limit).map((f) => ({
      id: String(f.food_id),
      name: f.name,
      name_am: f.name_am || f.name,
      kcal: Math.round(Number(f.food_macronutrients?.calories_kcal || 0)),
      protein: Number((f.food_macronutrients?.protein_g || 0).toFixed(1)),
      carbs: Number((f.food_macronutrients?.carbs_g || 0).toFixed(1)),
      fat: Number((f.food_macronutrients?.fat_g || 0).toFixed(1)),
      price_etb: Number(f.price_per_portion_etb || 65),
      vehicle_type: f.vehicle_type || 'none',
      score: Math.round(Number(f.aiScore || 50)),
    }));
  }

  static buildPlanPrompt(input: DeepSeekPlanInput): string {
    const shortlist = DeepSeekNutritionService.buildShortlist(
      Array.from(new Map(
        Object.values(input.eligibleByMeal || {}).flat().map((f) => [String(f.food_id), f]),
      ).values()),
    );
    const prefs = input.userProfile?.food_preferences || {};
    const context = {
      goal: input.userProfile?.goal || 'maintenance',
      budget: input.userProfile?.daily_budget || 'medium',
      restrictions: input.userProfile?.restrictions || [],
      allergies: input.userProfile?.allergies || [],
      dislikes: input.userProfile?.disliked_foods || [],
      sickness: input.userProfile?.current_sickness || [],
      spicePreference: prefs.spiceLevel || 'any',
      mealStyle: prefs.mealStyle || 'balanced',
      recentFoodIds: (input.recentFoodIds || []).slice(-12),
    };

    return `You are a precise Ethiopian sports-nutrition meal composer.
Create a ${input.dayCount}-day meal plan that is culturally authentic, varied and practical.

STRICT RULES:
1. Use ONLY food IDs present in CANDIDATES. Never invent, rename or add foods.
2. Do NOT output calorie, macro, price or nutrient numbers — we calculate those from our database.
3. Every meal must have 1-4 items. "quantity" is a portion multiplier between 0.25 and 2.
4. Ethiopian pairing: stews/tibs/shiro/wot with injera; egg/ful breakfast with dabo.
5. Vary meals across days. Repeat the same main dish at most once in ${input.dayCount} days.
6. Respect the profile context exactly. Avoid allergies, dislikes, restricted and fasting-day foods.
7. "reason" must be a short natural-language note (max 12 words) about fit/taste/budget.

PROFILE CONTEXT:
${JSON.stringify(context)}

DAILY TARGETS (informational only — do not repeat in output):
${JSON.stringify(input.dailyTargets)}

MEAL TARGETS (informational only):
${JSON.stringify(input.mealSplits)}

CANDIDATES (id, name, Amharic name, per-portion macros, ETB price, serving vehicle, our rank score):
${JSON.stringify(shortlist)}

Return ONLY this JSON shape (no markdown, no explanation outside JSON):
{
  "days": [
    {
      "dayIndex": 0,
      "meals": [
        {
          "mealType": "breakfast",
          "items": [{ "foodId": "id-from-candidates", "quantity": 1, "reason": "brief note" }],
          "reason": "brief note"
        }
      ]
    }
  ]
}`;
  }

  /** Parse a chat-completion message, tolerating accidental markdown fences. */
  static parseJson(content: string | undefined | null): any | null {
    if (!content) return null;
    let text = String(content).trim();
    const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fenced) text = fenced[1].trim();
    try {
      return JSON.parse(text);
    } catch {
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try {
          return JSON.parse(text.slice(start, end + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  private async callApi(prompt: string, timeoutMs: number): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          temperature: 0.5,
          max_tokens: 6000,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`DeepSeek HTTP ${response.status}`);
      }
      const payload: any = await response.json();
      return payload?.choices?.[0]?.message?.content || null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Stage 2: compose the plan. Returns null on any failure so Stage 3 can fallback. */
  async composePlan(input: DeepSeekPlanInput): Promise<DeepSeekPlan | null> {
    if (!this.apiKey) {
      this.logger.warn('DEEPSEEK_API_KEY is not configured; using deterministic meal assembly.');
      return null;
    }
    try {
      const content = await this.callApi(DeepSeekNutritionService.buildPlanPrompt(input), this.timeoutMs);
      const parsed = DeepSeekNutritionService.parseJson(content);
      if (!Array.isArray(parsed?.days)) throw new Error('DeepSeek response has no days array');
      return DeepSeekNutritionService.validatePlan(parsed, input);
    } catch (error: any) {
      this.logger.warn(`DeepSeek plan unavailable (${error?.message || error}); using deterministic fallback.`);
      return null;
    }
  }

  /**
   * Deterministic validation: drop unknown IDs, clamp portions, and reject the
   * whole plan if any meal cannot be satisfied from eligible foods.
   */
  static validatePlan(raw: any, input: DeepSeekPlanInput): DeepSeekPlan | null {
    const expectedMeals = (input.mealSplits || []).map((s) => s.mealType);
    const days: DeepSeekDay[] = [];
    const usedMainDish = new Map<string, number>();

    for (let dayIndex = 0; dayIndex < input.dayCount; dayIndex++) {
      const rawDay = (raw.days || []).find((d: any) => Number(d?.dayIndex) === dayIndex) || raw.days?.[dayIndex];
      if (!rawDay || !Array.isArray(rawDay.meals)) return null;

      const meals: DeepSeekMeal[] = [];
      for (const mealType of expectedMeals) {
        const rawMeal = rawDay.meals.find((m: any) =>
          String(m?.mealType || '').toLowerCase() === mealType.toLowerCase(),
        );
        if (!rawMeal || !Array.isArray(rawMeal.items)) return null;

        const eligible = new Set(
          (input.eligibleByMeal?.[mealType] || []).map((f) => String(f.food_id)),
        );
        const byId = new Map(
          (input.eligibleByMeal?.[mealType] || []).map((f) => [String(f.food_id), f]),
        );
        const seen = new Set<string>();
        const items: DeepSeekMealItem[] = [];
        for (const candidate of rawMeal.items) {
          const foodId = String(candidate?.foodId || '');
          if (!eligible.has(foodId) || seen.has(foodId)) continue;
          const food = byId.get(foodId);
          seen.add(foodId);
          const upper = getMaxPortions(food?.name || '');
          const quantity = Math.max(0.25, Math.min(upper, Number(candidate?.quantity) || 1));
          items.push({
            foodId,
            quantity: Number(quantity.toFixed(2)),
            reason: typeof candidate?.reason === 'string' ? candidate.reason.slice(0, 160) : undefined,
          });
          if (items.length >= 4) break;
        }
        if (items.length === 0) return null;

        if (!mealType.toLowerCase().includes('snack')) {
          const main = items[0].foodId;
          const count = usedMainDish.get(main) || 0;
          if (count >= 2) return null; // same main dish more than twice in the week
          usedMainDish.set(main, count + 1);
        }

        meals.push({
          mealType,
          items,
          reason: typeof rawMeal.reason === 'string' ? rawMeal.reason.slice(0, 160) : undefined,
        });
      }
      days.push({ dayIndex, meals });
    }
    return { days };
  }

  /** Optional, time-boxed swap ranking with deterministic validation. */
  async rankSwaps(input: DeepSeekSwapInput): Promise<DeepSeekSwapResult | null> {
    if (!this.apiKey || !input.candidates?.length) return null;
    const shortlist = DeepSeekNutritionService.buildShortlist(input.candidates, 18);
    const prompt = `Rank these foods as replacements for "${input.originalName}" in a ${input.mealPeriod} meal.
Goal: ${input.goal}. Budget: ${input.budget}. Restrictions: ${JSON.stringify(input.restrictions)}.
Current sickness: ${JSON.stringify(input.currentSickness || [])}.
Return ONLY JSON: {"orderedIds":["id",...],"reason":"one short sentence"}.
Use ONLY these IDs: ${JSON.stringify(shortlist.map((f) => f.id))}.
Do not output nutrition numbers or new foods.`;
    try {
      const content = await this.callApi(prompt, Math.min(this.timeoutMs, 9000));
      const parsed = DeepSeekNutritionService.parseJson(content);
      if (!Array.isArray(parsed?.orderedIds)) return null;
      const allowed = new Set(shortlist.map((f) => f.id));
      const orderedIds = parsed.orderedIds.map(String).filter((id: string) => allowed.has(id));
      if (orderedIds.length === 0) return null;
      return {
        orderedIds,
        reason: typeof parsed.reason === 'string' ? parsed.reason.slice(0, 200) : undefined,
      };
    } catch (error: any) {
      this.logger.warn(`DeepSeek swap ranking unavailable (${error?.message || error}); using deterministic ranking.`);
      return null;
    }
  }
}
