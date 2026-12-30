// Shared compact types + builders for the expanded raw-food / dish seed data.

export type Macros = {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  sugar_g: number | null;
  saturated_fat_g: number | null;
  trans_fat_g: number | null;
  cholesterol_mg: number | null;
};

export type Micros = {
  sodium_mg: number | null;
  potassium_mg: number | null;
  calcium_mg: number | null;
  iron_mg: number | null;
  magnesium_mg: number | null;
  zinc_mg: number | null;
  phosphorus_mg: number | null;
  vitamin_a_mcg: number | null;
  vitamin_c_mg: number | null;
  vitamin_d_iu: number | null;
  vitamin_b12_mcg: number | null;
  folate_mcg: number | null;
};

export type Portion = {
  name: string;
  name_am?: string;
  type: 'edible' | 'as_bought' | 'cooked';
  grams: number;
  is_default?: boolean;
  pair_key?: string;
};

export type Step = {
  instruction: string;
  instruction_am: string;
  duration_minutes?: number | null;
};

export type SeedIngredient = {
  key: string;
  name: string;
  name_am: string;
  category: string;
  description: string;
  description_am: string;
  macros: Macros;
  micros: Micros;
  portions: Portion[];
  price_per_kg: number;
  allergens?: string[];
  verified_tags: string[];
  extra_tags?: string[];
  color_tags?: string[];
  cooked_yield_factor?: number;
  cooked_yield_source?: string;
  source?: { name: string; ref: string; date: string };
};

export type RecipeLine = {
  ref: string;
  quantity: number;
  unit: string;
  grams_equivalent: number;
  weight_basis: 'edible' | 'as_bought' | 'raw' | 'cooked';
  role?: string;
};

export type SeedPrepared = {
  key: string;
  name: string;
  name_am: string;
  category: string;
  description: string;
  description_am: string;
  servings: number;
  final_weight_g: number;
  final_weight_source: string;
  prep_time_min: number;
  cook_time_min: number;
  difficulty: string;
  lines: RecipeLine[];
  steps: Step[];
  portions: Portion[];
};

export const USDA_SOURCE = {
  name: 'USDA FoodData Central',
  ref: 'USDA SR Legacy reference values (seed subset)',
  date: '2026-12-30',
};
export const EFCT_SOURCE = {
  name: 'Ethiopian Food Composition Table',
  ref: 'EFCT / HAIIL legacy reference (seed subset - verify before production)',
  date: '2026-12-30',
};
export const PRICE_SOURCE =
  'HAIIL sample estimate - Addis Ababa market, Dec 2026 (verify before production)';
export const FINAL_WEIGHT_SOURCE =
  'HAIIL sample kitchen batch measurement, Dec 2026 (verify with scale)';
export const TAG_SOURCE = 'Seed dataset tag review, Dec 2026';

// n = [kcal, protein, carbs, fat, fiber, sugar, satFat, transFat, chol,
//      sodium, potassium, calcium, iron, magnesium, zinc, phosphorus,
//      vitA, vitC, vitD, vitB12, folate]
export type NutrientTuple = [
  number, number, number, number,
  number | null, number | null, number | null, number | null, number | null,
  number | null, number | null, number | null, number | null, number | null,
  number | null, number | null, number | null, number | null, number | null,
  number | null, number | null,
];

export interface IngredientSpec {
  key: string;
  name: string;
  nameAm: string;
  category: string;
  n: NutrientTuple;
  price: number;
  yieldPct?: number; // edible yield %, default 100
  portion?: [name: string, nameAm: string, edibleGrams: number, asBoughtGrams: number];
  tags?: string[]; // explicit verified tags; default by category
  addon?: boolean;
  colors: string[];
  allergens?: string[];
  source?: 'usda' | 'efct';
  desc?: string;
  descAm?: string;
  cookedYieldFactor?: number;
  cookedYieldSource?: string;
}

const PLANT_CATEGORIES = new Set([
  'Vegetables',
  'Fruits',
  'Grains & Starches',
  'Starchy Roots',
  'Legumes',
  'Nuts & Seeds',
  'Fats & Oils',
  'Herbs & Spices',
]);

export function buildIngredient(spec: IngredientSpec): SeedIngredient {
  const n = spec.n;
  const macros: Macros = {
    calories_kcal: n[0],
    protein_g: n[1],
    carbs_g: n[2],
    fat_g: n[3],
    fiber_g: n[4],
    sugar_g: n[5],
    saturated_fat_g: n[6],
    trans_fat_g: n[7],
    cholesterol_mg: n[8],
  };
  const micros: Micros = {
    sodium_mg: n[9],
    potassium_mg: n[10],
    calcium_mg: n[11],
    iron_mg: n[12],
    magnesium_mg: n[13],
    zinc_mg: n[14],
    phosphorus_mg: n[15],
    vitamin_a_mcg: n[16],
    vitamin_c_mg: n[17],
    vitamin_d_iu: n[18],
    vitamin_b12_mcg: n[19],
    folate_mcg: n[20],
  };

  const pairKey = `${spec.key}_default`;
  const portions: Portion[] = [];
  if (spec.portion) {
    const [pName, pNameAm, edibleGrams, asBoughtGrams] = spec.portion;
    portions.push({
      name: pName,
      name_am: pNameAm,
      type: 'edible',
      grams: edibleGrams,
      is_default: true,
      pair_key: pairKey,
    });
    portions.push({
      name: `${pName} (as bought)`,
      name_am: `${pNameAm} (የተገዛ)`,
      type: 'as_bought',
      grams: asBoughtGrams,
      pair_key: pairKey,
    });
  } else {
    const yieldPct = spec.yieldPct ?? 100;
    portions.push({
      name: '100 g edible',
      name_am: '100 ግራም የሚበላ',
      type: 'edible',
      grams: 100,
      is_default: true,
      pair_key: pairKey,
    });
    portions.push({
      name: '100 g edible, as bought',
      name_am: '100 ግራም የሚበላ (የተገዛ)',
      type: 'as_bought',
      grams: Math.round((10000 / yieldPct) * 10) / 10,
      pair_key: pairKey,
    });
  }

  const defaultTags =
    spec.tags ??
    (PLANT_CATEGORIES.has(spec.category)
      ? ['vegan', 'fasting_friendly', 'gluten_free']
      : ['gluten_free']);

  const description =
    spec.desc ??
    (spec.addon
      ? 'Ready to eat; wash or peel as needed, then add to the dish.'
      : `Raw ${spec.name.toLowerCase()}; prepare as directed in the recipe.`);
  const descriptionAm =
    spec.descAm ??
    (spec.addon
      ? `${spec.nameAm}፤ ለመብላት ዝግጁ ነው፤ እንደ አስፈላጊነቱ ያጠቡና ጨምሩ።`
      : `${spec.nameAm}፤ ጥሬ ንጥረ ነገር ነው፤ በምግብ አሰራሩ መሠረት ያዘጋጁ።`);

  const result: SeedIngredient = {
    key: spec.key,
    name: spec.name,
    name_am: spec.nameAm,
    category: spec.category,
    description,
    description_am: descriptionAm,
    macros,
    micros,
    portions,
    price_per_kg: spec.price,
    allergens: spec.allergens,
    verified_tags: defaultTags,
    extra_tags: spec.addon ? ['suggestion_addon'] : undefined,
    color_tags: spec.colors,
    source: spec.source === 'efct' ? EFCT_SOURCE : USDA_SOURCE,
  };
  if (spec.cookedYieldFactor !== undefined) {
    result.cooked_yield_factor = spec.cookedYieldFactor;
    result.cooked_yield_source = spec.cookedYieldSource ?? FINAL_WEIGHT_SOURCE;
  }
  return result;
}

export function buildIngredients(specs: IngredientSpec[]): SeedIngredient[] {
  return specs.map(buildIngredient);
}
