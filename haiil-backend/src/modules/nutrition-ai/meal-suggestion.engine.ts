// Composes ready-to-serve meal suggestions from the three-level catalog.
//
// Rules:
//  - A "cooked food" is an active prepared_food with its own recipe.
//  - "Raw add-ons" are active ingredients tagged `suggestion_addon`.
//  - Each suggestion = one serving of the cooked base + one or two add-ons,
//    measured with the add-on's default edible portion.
//  - Nutrients, cost, allergens, verified tags, colour tags and source trace
//    follow exactly the same rules as the pure recipe engine. Because the base
//    recipe and every add-on are already validated by calculateCatalog(), the
//    candidate combinations are composed directly in memory instead of running
//    the engine on thousands of synthetic recipes. This keeps the engine fast
//    with a broad catalog (many bases and dozens of add-ons).
//  - Selection is deterministic and variety-aware:
//      * candidates are scored by protein density (g protein per 100 kcal);
//      * strict passes first spread suggestions across distinct bases, distinct
//        add-on foods, add-on categories (e.g. fruit / nuts / dairy / protein),
//        and forbid pairing two add-ons from the same category;
//      * one- and two-add-on combinations are both considered;
//      * later passes relax only the constraints needed to fill the limit.
//  - Suggestions are generated in memory (not persisted); generated dishes are
//    treated as unapproved (is_active = false).

import {
  MICRO_KEYS,
  MACRO_KEYS,
  NutritionCalculationError,
  calculateCatalog,
  type CalculatedFood,
  type CatalogInput,
  type FoodDefinition,
  type MacroValues,
  type MicroValues,
  type NutrientValues,
  type RecipeStepInput,
  type SourceTraceEntry,
} from './recipe-nutrition.engine';

export interface ComposeSuggestionOptions {
  region?: string | null;
  limit?: number;
}

export interface SuggestionStep {
  step_number: number;
  instruction: string;
  instruction_am: string | null;
  duration_minutes: number | null;
  phase: 'base' | 'assembly';
}

export interface SuggestionAddon {
  food_id: string;
  name: string;
  label: string;
  name_am: string | null;
  grams: number;
  portion_name: string | null;
  description: string | null;
  description_am: string | null;
}

export interface SuggestionBase {
  food_id: string;
  name: string;
  name_am: string | null;
  serving_grams: number;
  recipe_servings: number;
  final_weight_g: number;
  prep_time_min: number | null;
  cook_time_min: number | null;
  total_time_min: number | null;
  cost_per_serving_etb: number | null;
}

export interface SuggestionBreakdownLine {
  ref: string;
  name: string;
  grams_equivalent: number;
  weight_basis: string;
  calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  cost_etb: number | null;
}

export interface MealSuggestion {
  id: string;
  name: string;
  image_url: string;
  base: SuggestionBase;
  addons: SuggestionAddon[];
  serving: {
    servings: 1;
    total_grams: number;
    serving_note: string;
    serving_note_am: string;
  };
  nutrition: {
    per_serving: NutrientValues;
    per_100g: NutrientValues;
  };
  cost: {
    region: string;
    total_etb: number;
    per_serving_etb: number;
  } | null;
  allergens: string[];
  verified_tags: string[];
  color_tags: string[];
  steps: SuggestionStep[];
  breakdown: SuggestionBreakdownLine[];
  sources: SourceTraceEntry[];
  score: {
    protein_per_100kcal: number;
    label: string;
  };
}

export interface ComposeSuggestionsResult {
  region: string | null;
  suggestions: MealSuggestion[];
  meta: {
    base_count: number;
    addon_count: number;
    candidate_count: number;
    returned: number;
    limit: number;
  };
}

interface AddonContext {
  food: FoodDefinition;
  item: CalculatedFood;
  grams: number;
  portionName: string | null;
  nutrients: NutrientValues;
  costEtb: number | null;
  purchasedGrams: number | null;
  categoryKey: string;
}

interface DraftCandidate {
  id: string;
  baseFood: FoodDefinition;
  baseItem: CalculatedFood;
  baseGrams: number;
  addons: AddonContext[];
  addonSetKey: string;
  dishName: string;
  proteinPer100kcal: number;
  sameCategoryPair: boolean;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function baseShortName(food: FoodDefinition): string {
  let short = String(food.name).split(' with ')[0].trim() || food.name;
  // Drop an unclosed parenthesis left behind after trimming a "with ..." tail,
  // e.g. "Key Wot (Beef Stew with Berbere)" -> "Key Wot".
  while (short.includes('(') && !short.includes(')')) {
    short = short.replace(/\s*\([^()]*$/, '').trim();
  }
  return short || food.name;
}

function addonLabel(food: FoodDefinition): string {
  const lower = food.name.toLowerCase();
  if (lower.includes('egg')) return 'Boiled Egg';
  if (lower.includes('beef')) return 'Roasted Beef';
  if (lower.includes('avocado')) return 'Avocado';
  const beforeComma = String(food.name).split(',')[0].trim();
  return beforeComma || food.name;
}

function defaultEdiblePortion(food: FoodDefinition): {
  grams: number;
  name: string | null;
} | null {
  const edible = (food.portions ?? []).filter(
    (portion) => (portion.portion_type ?? 'edible') === 'edible',
  );
  if (edible.length === 0) return null;
  const preferred = edible.find((portion) => portion.is_default === true) ?? edible[0];
  const grams = Number(preferred.grams_equivalent);
  if (!Number.isFinite(grams) || grams <= 0) return null;
  return { grams, name: preferred.portion_name ?? null };
}

function resolveAsBoughtRatio(food: FoodDefinition): number {
  const portions = food.portions ?? [];
  const edible = portions.filter((portion) => portion.portion_type === 'edible');
  const asBought = portions.filter((portion) => portion.portion_type === 'as_bought');
  if (edible.length === 0 || asBought.length === 0) {
    throw new NutritionCalculationError(
      'MISSING_PORTION',
      `Pricing "${food.name}" requires both an edible and an as_bought portion`,
    );
  }
  let ediblePortion = undefined as (typeof edible)[number] | undefined;
  let asBoughtPortion = undefined as (typeof asBought)[number] | undefined;
  const pairedKeys = new Set(
    edible.map((portion) => portion.pair_key).filter((key): key is string => Boolean(key)),
  );
  for (const key of pairedKeys) {
    const e = edible.find((portion) => portion.pair_key === key);
    const b = asBought.find((portion) => portion.pair_key === key);
    if (e && b) {
      ediblePortion = e;
      asBoughtPortion = b;
      break;
    }
  }
  if (!ediblePortion || !asBoughtPortion) {
    if (edible.length === 1 && asBought.length === 1) {
      ediblePortion = edible[0];
      asBoughtPortion = asBought[0];
    } else {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Ambiguous edible/as_bought portions for "${food.name}"`,
      );
    }
  }
  const eGrams = Number(ediblePortion.grams_equivalent);
  const bGrams = Number(asBoughtPortion.grams_equivalent);
  if (!Number.isFinite(eGrams) || !Number.isFinite(bGrams) || eGrams <= 0 || bGrams <= 0) {
    throw new NutritionCalculationError(
      'INVALID_INPUT',
      `Portion grams must be positive for "${food.name}"`,
    );
  }
  return bGrams / eGrams;
}

function resolvePricePerKg(
  food: FoodDefinition,
  region: string,
): number {
  const wanted = region.trim().toLowerCase();
  const row = (food.prices ?? []).find(
    (price) => String(price.region ?? '').trim().toLowerCase() === wanted,
  );
  if (!row || row.avg_price_per_kg === null || row.avg_price_per_kg === undefined) {
    throw new NutritionCalculationError(
      'MISSING_PRICE',
      `Missing price per kg for "${food.name}" in region "${region}"`,
    );
  }
  const value = Number(row.avg_price_per_kg);
  if (!Number.isFinite(value)) {
    throw new NutritionCalculationError(
      'INVALID_NUTRIENT',
      `average price per kg for "${food.name}" is not finite`,
    );
  }
  return value;
}

function scaleNutrients(values: NutrientValues, factor: number): NutrientValues {
  const macros = {} as MacroValues;
  for (const key of MACRO_KEYS) {
    const value = values.macros[key];
    macros[key] = value === null || value === undefined ? null : value * factor;
  }
  const micros = {} as MicroValues;
  for (const key of MICRO_KEYS) {
    const value = values.micros[key];
    micros[key] = value === null || value === undefined ? null : value * factor;
  }
  return { macros, micros };
}

function addNutrients(a: NutrientValues, b: NutrientValues): NutrientValues {
  const macros = {} as MacroValues;
  for (const key of MACRO_KEYS) {
    const av = a.macros[key];
    const bv = b.macros[key];
    macros[key] = av === null || bv === null ? null : av + bv;
  }
  const micros = {} as MicroValues;
  for (const key of MICRO_KEYS) {
    const av = a.micros[key];
    const bv = b.micros[key];
    micros[key] = av === null || bv === null ? null : av + bv;
  }
  return { macros, micros };
}

function dedupeSources(entries: SourceTraceEntry[]): SourceTraceEntry[] {
  const seen = new Set<string>();
  const out: SourceTraceEntry[] = [];
  for (const entry of entries) {
    const key = [
      entry.food_id,
      entry.nutrient_group,
      entry.source.name,
      entry.source.ref ?? '',
      entry.source.date ?? '',
    ].join('|');
    if (!seen.has(key)) {
      seen.add(key);
      out.push(entry);
    }
  }
  return out;
}

function mapStep(
  step: RecipeStepInput,
  phase: 'base' | 'assembly',
  stepNumber: number,
): SuggestionStep {
  return {
    step_number: stepNumber,
    instruction: step.instruction,
    instruction_am: step.instruction_am ?? null,
    duration_minutes:
      step.duration_minutes === null || step.duration_minutes === undefined
        ? null
        : step.duration_minutes,
    phase,
  };
}

function assemblyStepText(addon: {
  food: FoodDefinition;
  grams: number;
  portionName: string | null;
}): { instruction: string; instruction_am: string } {
  const label = addonLabel(addon.food);
  const portion = addon.portionName ? ` (${addon.portionName})` : '';
  const description = addon.food.description ? ` ${addon.food.description}` : '';
  const descriptionAm = addon.food.description_am
    ? ` ${addon.food.description_am}`
    : '';
  return {
    instruction: `Add ${addon.grams} g ${label}${portion}.${description}`.trim(),
    instruction_am: `${addon.grams} ግራም ${addon.food.name_am ?? label} ጨምሩ።${descriptionAm}`.trim(),
  };
}

/**
 * Build suggestions from a catalog. Throws if the catalog itself cannot be
 * calculated (missing nutrients/sources/prices), just like calculateCatalog.
 */
export function composeMealSuggestions(
  catalog: CatalogInput,
  options: ComposeSuggestionOptions = {},
): ComposeSuggestionsResult {
  const region = options.region ?? catalog.region ?? null;
  const limit = Math.max(1, Math.floor(options.limit ?? 5));
  const baseCalculation = calculateCatalog(catalog, { region });

  const bases = catalog.foods.filter((food) => {
    const item = baseCalculation.items[food.id];
    return (
      food.food_type === 'prepared_food' &&
      food.is_active === true &&
      Boolean(food.recipe) &&
      Boolean(item?.recipe) &&
      baseCalculation.items[food.id].is_active
    );
  });

  const addonFoods = catalog.foods.filter((food) => {
    const item = baseCalculation.items[food.id];
    return (
      food.food_type === 'ingredient' &&
      food.is_active === true &&
      Boolean(item) &&
      (food.tags ?? []).some((tag) => tag.toLowerCase() === 'suggestion_addon') &&
      defaultEdiblePortion(food) !== null
    );
  });

  if (bases.length === 0) {
    throw new Error(
      'No active cooked prepared_food with a recipe found for suggestions',
    );
  }
  if (addonFoods.length === 0) {
    throw new Error(
      'No active ingredients tagged "suggestion_addon" found for suggestions',
    );
  }

  // Pre-compute each add-on once: contribution of one default edible portion,
  // its priced cost, and its category (for variety).
  const addonContexts: AddonContext[] = addonFoods.map((food) => {
    const portion = defaultEdiblePortion(food)!;
    const item = baseCalculation.items[food.id];
    const nutrients = scaleNutrients(item.per_100g, portion.grams / 100);
    let costEtb: number | null = null;
    let purchasedGrams: number | null = null;
    if (region) {
      const pricePerKg = resolvePricePerKg(food, region);
      const ratio = resolveAsBoughtRatio(food);
      purchasedGrams = portion.grams * ratio;
      costEtb = (pricePerKg * purchasedGrams) / 1000;
    }
    return {
      food,
      item,
      grams: portion.grams,
      portionName: portion.name,
      nutrients,
      costEtb,
      purchasedGrams,
      categoryKey: food.category
        ? food.category.trim().toLowerCase() || 'other'
        : `food:${food.id}`,
    };
  });

  const drafts: DraftCandidate[] = [];
  const baseContext = bases.map((baseFood) => {
    const baseItem = baseCalculation.items[baseFood.id];
    const baseRecipe = baseItem.recipe!;
    return { baseFood, baseItem, baseGrams: baseRecipe.serving_grams };
  });

  for (const { baseFood, baseItem, baseGrams } of baseContext) {
    const basePerServing = baseItem.recipe!.per_serving;
    for (let i = 0; i < addonContexts.length; i++) {
      const first = addonContexts[i];
      const singles: AddonContext[][] = [[first]];
      for (let j = i + 1; j < addonContexts.length; j++) {
        const second = addonContexts[j];
        singles.push([first, second]);
      }
      for (const addons of singles) {
        let total = addNutrients(basePerServing, addons[0].nutrients);
        if (addons.length === 2) total = addNutrients(total, addons[1].nutrients);
        const calories = total.macros.calories_kcal ?? 0;
        const protein = total.macros.protein_g ?? 0;
        const proteinPer100kcal = calories > 0 ? (protein / calories) * 100 : 0;
        const labels = addons.map((addon) => addonLabel(addon.food));
        const id = slugify(`${baseShortName(baseFood)}-${labels.join('-')}`);
        const dishName = `${baseShortName(baseFood)} Bowl with ${labels.join(' & ')}`;
        const addonSetKey = addons
          .map((addon) => addon.food.id)
          .sort()
          .join('+');
        const sameCategoryPair =
          addons.length === 2 && addons[0].categoryKey === addons[1].categoryKey;
        drafts.push({
          id,
          baseFood,
          baseItem,
          baseGrams,
          addons,
          addonSetKey,
          dishName,
          proteinPer100kcal,
          sameCategoryPair,
        });
      }
    }
  }

  const sorted = [...drafts].sort(
    (a, b) =>
      b.proteinPer100kcal - a.proteinPer100kcal ||
      a.dishName.localeCompare(b.dishName) ||
      a.id.localeCompare(b.id),
  );

  const selected: DraftCandidate[] = [];
  const selectedIds = new Set<string>();
  const usedSets = new Set<string>();
  const perBase = new Map<string, number>();
  const perAddon = new Map<string, number>();
  const perCategory = new Map<string, number>();

  const passes = [
    { enforceSets: true, distinctPairCategories: true, maxPerBase: 1, maxPerAddon: 1, maxPerCategory: 2 },
    // Coverage: in a small catalog, make sure every add-on appears once before
    // any add-on (or base) is repeated.
    {
      enforceSets: true,
      distinctPairCategories: true,
      maxPerBase: Number.POSITIVE_INFINITY,
      maxPerAddon: 1,
      maxPerCategory: Number.POSITIVE_INFINITY,
    },
    { enforceSets: true, distinctPairCategories: true, maxPerBase: 1, maxPerAddon: 2, maxPerCategory: 3 },
    { enforceSets: false, distinctPairCategories: true, maxPerBase: 1, maxPerAddon: 2, maxPerCategory: 4 },
    { enforceSets: false, distinctPairCategories: false, maxPerBase: 2, maxPerAddon: 3, maxPerCategory: 99 },
    {
      enforceSets: false,
      distinctPairCategories: false,
      maxPerBase: Number.POSITIVE_INFINITY,
      maxPerAddon: Number.POSITIVE_INFINITY,
      maxPerCategory: Number.POSITIVE_INFINITY,
    },
  ];

  for (const pass of passes) {
    if (selected.length >= limit) break;
    for (const candidate of sorted) {
      if (selected.length >= limit) break;
      if (selectedIds.has(candidate.id)) continue;
      if (pass.enforceSets && usedSets.has(candidate.addonSetKey)) continue;
      if (pass.distinctPairCategories && candidate.sameCategoryPair) continue;
      if ((perBase.get(candidate.baseFood.id) ?? 0) >= pass.maxPerBase) continue;
      const exceedsAddonCap = candidate.addons.some(
        (addon) => (perAddon.get(addon.food.id) ?? 0) >= pass.maxPerAddon,
      );
      if (exceedsAddonCap) continue;

      const categoryCount = new Map<string, number>();
      for (const addon of candidate.addons) {
        categoryCount.set(
          addon.categoryKey,
          (categoryCount.get(addon.categoryKey) ?? 0) + 1,
        );
      }
      let exceedsCategoryCap = false;
      for (const [category, count] of categoryCount) {
        if ((perCategory.get(category) ?? 0) + count > pass.maxPerCategory) {
          exceedsCategoryCap = true;
          break;
        }
      }
      if (exceedsCategoryCap) continue;

      selected.push(candidate);
      selectedIds.add(candidate.id);
      usedSets.add(candidate.addonSetKey);
      perBase.set(
        candidate.baseFood.id,
        (perBase.get(candidate.baseFood.id) ?? 0) + 1,
      );
      for (const addon of candidate.addons) {
        perAddon.set(addon.food.id, (perAddon.get(addon.food.id) ?? 0) + 1);
        perCategory.set(
          addon.categoryKey,
          (perCategory.get(addon.categoryKey) ?? 0) + 1,
        );
      }
    }
  }

  const suggestions: MealSuggestion[] = selected.map((candidate) => {
    const baseFood = candidate.baseFood;
    const baseItem = candidate.baseItem;
    const baseRecipe = baseItem.recipe!;
    const basePerServing = baseRecipe.per_serving;

    let total = basePerServing;
    for (const addon of candidate.addons) {
      total = addNutrients(total, addon.nutrients);
    }
    const totalGrams =
      candidate.baseGrams + candidate.addons.reduce((sum, addon) => sum + addon.grams, 0);
    const per100g = scaleNutrients(total, 100 / totalGrams);

    const baseCost = baseRecipe.price?.per_serving_etb ?? null;
    const totalCost =
      baseCost === null
        ? null
        : baseCost + candidate.addons.reduce((sum, a) => sum + (a.costEtb ?? 0), 0);
    const cost =
      region && totalCost !== null
        ? { region, total_etb: totalCost, per_serving_etb: totalCost }
        : null;

    const allergens = [
      ...new Set([
        ...baseItem.allergens,
        ...candidate.addons.flatMap((addon) => addon.item.allergens),
      ]),
    ].sort();

    const verifiedTags = [...baseItem.verified_tags]
      .filter((tag) =>
        candidate.addons.every((addon) => addon.item.verified_tags.includes(tag)),
      )
      .sort();

    const colorTags = [
      ...new Set([
        ...baseItem.color_tags,
        ...candidate.addons.flatMap((addon) => addon.item.color_tags),
      ]),
    ].sort();

    const baseSteps = (baseFood.recipe?.steps ?? [])
      .slice()
      .sort((a, b) => a.step_number - b.step_number)
      .map((step, index) => mapStep(step, 'base', index + 1));

    const assemblySteps: SuggestionStep[] = [];
    let nextNumber = baseSteps.length + 1;

    assemblySteps.push({
      step_number: nextNumber++,
      instruction: `Place ${candidate.baseGrams} g of ${baseFood.name} in a serving bowl.`,
      instruction_am: `${candidate.baseGrams} ግራም ${baseFood.name_am ?? baseFood.name} በማቅረቢያ ጎድጓዳ ሳህን ውስጥ ያዘጋጁ።`,
      duration_minutes: null,
      phase: 'assembly',
    });
    for (const addon of candidate.addons) {
      const text = assemblyStepText(addon);
      assemblySteps.push({
        step_number: nextNumber++,
        instruction: text.instruction,
        instruction_am: text.instruction_am,
        duration_minutes: null,
        phase: 'assembly',
      });
    }
    assemblySteps.push({
      step_number: nextNumber++,
      instruction: `Serve immediately while the ${baseShortName(baseFood)} is warm.`,
      instruction_am: 'ወዲያውኑ በሞቀው ጊዜ ያቅርቡ።',
      duration_minutes: null,
      phase: 'assembly',
    });

    const addonSummary = candidate.addons
      .map((addon) => `${addonLabel(addon.food)} ${addon.grams} g`)
      .join(' + ');
    const servingNote = `Serve ${candidate.baseGrams} g ${baseFood.name} topped with ${addonSummary}.`;
    const servingNoteAm = `${candidate.baseGrams} ግራም ${baseFood.name_am ?? baseFood.name} ላይ ${candidate.addons
      .map((addon) => `${addonLabel(addon.food)} ${addon.grams} ግራም`)
      .join(' እና ')} ጨምረው ያቅርቡ።`;

    const breakdown: SuggestionBreakdownLine[] = [
      {
        ref: baseFood.id,
        name: baseFood.name,
        grams_equivalent: candidate.baseGrams,
        weight_basis: 'cooked',
        calories_kcal: basePerServing.macros.calories_kcal,
        protein_g: basePerServing.macros.protein_g,
        carbs_g: basePerServing.macros.carbs_g,
        fat_g: basePerServing.macros.fat_g,
        fiber_g: basePerServing.macros.fiber_g,
        cost_etb: baseCost,
      },
      ...candidate.addons.map((addon) => ({
        ref: addon.food.id,
        name: addon.food.name,
        grams_equivalent: addon.grams,
        weight_basis: 'edible',
        calories_kcal: addon.nutrients.macros.calories_kcal,
        protein_g: addon.nutrients.macros.protein_g,
        carbs_g: addon.nutrients.macros.carbs_g,
        fat_g: addon.nutrients.macros.fat_g,
        fiber_g: addon.nutrients.macros.fiber_g,
        cost_etb: addon.costEtb,
      })),
    ];

    const sources: SourceTraceEntry[] = dedupeSources([
      ...baseItem.source_trace,
      ...candidate.addons.flatMap((addon) => addon.item.source_trace),
    ]);

    const prep = baseFood.recipe?.prep_time_min ?? null;
    const cook = baseFood.recipe?.cook_time_min ?? null;
    const totalTime = prep !== null || cook !== null ? (prep ?? 0) + (cook ?? 0) : null;

    return {
      id: candidate.id,
      name: candidate.dishName,
      image_url: `/api/suggestions/${encodeURIComponent(candidate.id)}/image.svg`,
      base: {
        food_id: baseFood.id,
        name: baseFood.name,
        name_am: baseFood.name_am ?? null,
        serving_grams: candidate.baseGrams,
        recipe_servings: baseRecipe.servings,
        final_weight_g: baseRecipe.final_weight_g,
        prep_time_min: prep,
        cook_time_min: cook,
        total_time_min: totalTime,
        cost_per_serving_etb: baseCost,
      },
      addons: candidate.addons.map((addon) => ({
        food_id: addon.food.id,
        name: addon.food.name,
        label: addonLabel(addon.food),
        name_am: addon.food.name_am ?? null,
        grams: addon.grams,
        portion_name: addon.portionName,
        description: addon.food.description ?? null,
        description_am: addon.food.description_am ?? null,
      })),
      serving: {
        servings: 1,
        total_grams: totalGrams,
        serving_note: servingNote,
        serving_note_am: servingNoteAm,
      },
      nutrition: {
        per_serving: total,
        per_100g: per100g,
      },
      cost,
      allergens,
      verified_tags: verifiedTags,
      color_tags: colorTags,
      steps: [...baseSteps, ...assemblySteps],
      breakdown,
      sources,
      score: {
        protein_per_100kcal: Math.round(candidate.proteinPer100kcal * 100) / 100,
        label: 'Protein density (g protein per 100 kcal)',
      },
    };
  });

  return {
    region,
    suggestions,
    meta: {
      base_count: bases.length,
      addon_count: addonFoods.length,
      candidate_count: drafts.length,
      returned: suggestions.length,
      limit,
    },
  };
}

