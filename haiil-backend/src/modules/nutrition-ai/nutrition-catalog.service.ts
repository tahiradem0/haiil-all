// src/modules/nutrition-ai/nutrition-catalog.service.ts
import { Logger } from '@nestjs/common';

/**
 * Single, defensive source for nutrition catalog reads.
 *
 * Optional metadata (Amharic names, ETB prices, tiers, spice/vehicle) is read
 * through `to_jsonb(...)`. That expression returns NULL when a column has not
 * been migrated yet, so an out-of-date database degrades to safe defaults
 * instead of throwing "column does not exist" during plan generation.
 */
export class NutritionCatalogService {
  private static readonly logger = new Logger(NutritionCatalogService.name);
  private static cachedFoods: { data: any[]; expiresAt: number } | null = null;
  private static readonly CACHE_MS = 120_000;

  static invalidateCache(): void {
    NutritionCatalogService.cachedFoods = null;
  }

  private static foodSelectSql(): string {
    return `
      SELECT f.food_id,
             f.name,
             COALESCE(NULLIF(to_jsonb(f)->>'name_am', ''), f.name) AS name_am,
             f.description,
             COALESCE(NULLIF(to_jsonb(f)->>'description_am', ''), f.description) AS description_am,
             f.food_culture, f.food_type, f.meal_type,
             f.is_active, f.is_recipe, f.image_url, f.in_season_months,
             COALESCE((to_jsonb(f)->>'price_per_portion_etb')::float, 65) AS price_per_portion_etb,
             COALESCE(NULLIF(to_jsonb(f)->>'budget_tier', ''), 'medium') AS budget_tier,
             COALESCE(NULLIF(to_jsonb(f)->>'spice_level', ''), 'mild') AS spice_level,
             COALESCE(NULLIF(to_jsonb(f)->>'vehicle_type', ''), 'none') AS vehicle_type,
             c.name AS category_name,
             (SELECT json_agg(json_build_object('allergens', json_build_object('name', a.name)))
                FROM food_allergens fa JOIN allergens a ON fa.allergen_id = a.allergen_id
               WHERE fa.food_id = f.food_id) AS food_allergens,
             (SELECT json_agg(json_build_object('food_tags', json_build_object('name', t.name)))
                FROM food_tag_map ftm JOIN food_tags t ON ftm.tag_id = t.tag_id
               WHERE ftm.food_id = f.food_id) AS food_tag_map,
             (SELECT json_agg(json_build_object('suitability_score', fms.suitability_score,
                                                'meal_types', json_build_object('name', mt.name)))
                FROM food_meal_suitability fms JOIN meal_types mt ON fms.meal_type_id = mt.meal_type_id
               WHERE fms.food_id = f.food_id) AS food_meal_suitability,
             (SELECT row_to_json(fm.*) FROM food_macronutrients fm WHERE fm.food_id = f.food_id) AS food_macronutrients,
             (SELECT row_to_json(fmic.*) FROM food_micronutrients fmic WHERE fmic.food_id = f.food_id) AS food_micronutrients,
             (SELECT row_to_json(fqm.*) FROM food_quality_metrics fqm WHERE fqm.food_id = f.food_id) AS food_quality_metrics,
             (SELECT json_agg(json_build_object('portion_name', fp.portion_name,
                                               'portion_name_am', COALESCE(NULLIF(to_jsonb(fp)->>'portion_name_am', ''), fp.portion_name),
                                               'grams_equivalent', fp.grams_equivalent,
                                               'is_default', fp.is_default))
                FROM food_portions fp WHERE fp.food_id = f.food_id) AS food_portions,
             (SELECT row_to_json(fmi.*) FROM food_macro_index fmi WHERE fmi.food_id = f.food_id) AS food_macro_index,
             (SELECT row_to_json(fgs.*) FROM food_goal_scores fgs WHERE fgs.food_id = f.food_id) AS food_goal_scores,
             (SELECT json_agg(fi.*) FROM food_interactions fi WHERE fi.food_id = f.food_id) AS food_interactions
        FROM foods f
        LEFT JOIN food_categories c ON f.category_id = c.category_id
       WHERE f.is_active = true
       ORDER BY f.food_id
       LIMIT 25 OFFSET ${'${offset}'}`;
  }

  /** Loads all active foods with full nutrition metadata (cached for 120s). */
  static async loadActiveFoods(prisma: any): Promise<any[]> {
    const cached = NutritionCatalogService.cachedFoods;
    if (cached && cached.expiresAt > Date.now() && cached.data.length > 0) {
      return cached.data;
    }

    const allFoods: any[] = [];
    const sql = NutritionCatalogService.foodSelectSql();
    for (let offset = 0; ; offset += 25) {
      const chunk = await prisma.$queryRawUnsafe(sql.replace('${offset}', String(offset)))
        .catch((error: any) => {
          NutritionCatalogService.logger.error(
            `Food catalog query failed at offset ${offset}: ${error?.message || error}`,
          );
          return null;
        });
      if (chunk === null) throw new Error('Unable to load the nutrition food catalog.');
      allFoods.push(...(chunk as any[]));
      if (chunk.length < 25) break;
    }

    if (allFoods.length > 0) {
      NutritionCatalogService.cachedFoods = {
        data: allFoods,
        expiresAt: Date.now() + NutritionCatalogService.CACHE_MS,
      };
    }
    NutritionCatalogService.logger.debug(`Loaded ${allFoods.length} active foods.`);
    return allFoods;
  }

  /** Optional profile metadata. Missing `food_preferences` column → `{}`. */
  static async loadProfileMeta(prisma: any, userId: string): Promise<any> {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT up.daily_budget,
              up.restrictions,
              up.disliked_foods,
              COALESCE((to_jsonb(up)->>'food_preferences')::jsonb, '{}'::jsonb) AS food_preferences
         FROM user_profiles up
        WHERE up.user_id = $1::uuid
        LIMIT 1`,
      userId,
    ).catch((error: any) => {
      NutritionCatalogService.logger.error(
        `Profile metadata query failed for ${userId}: ${error?.message || error}`,
      );
      return [];
    });
    return (rows as any[])?.[0] || {};
  }
}
