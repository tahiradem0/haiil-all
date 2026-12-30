// Seeds a small, honest sample catalog for the local five-suggestion demo.
//
// Raw ingredients + two cooked prepared foods (with recipes, measured sample
// final weights, Amharic steps) + portions + per-kg Addis Ababa prices + named
// sources (USDA FoodData Central) + allergens/tags.
//
// Every prepared food is calculated afterwards by:
//   npm run nutrition:calculate -- --region="Addis Ababa" --write
//
// Values labelled "HAIIL sample ..." are demo assumptions and must be replaced
// with real kitchen measurements / verified market prices before production.
import 'dotenv/config';
import { Client } from 'pg';
import { vegetableIngredients } from './data/ingredients-vegetables';
import { fruitIngredients } from './data/ingredients-fruits';
import { grainRootLegumeNutIngredients } from './data/ingredients-grains-roots-legumes';
import { proteinDairyFatSpiceIngredients } from './data/ingredients-proteins-dairy-fats-spices';
import { ethiopianDishes } from './data/dishes-ethiopian';
import { modernDishes } from './data/dishes-modern';

type Macros = {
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

type Micros = {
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

type Portion = {
  name: string;
  name_am?: string;
  type: 'edible' | 'as_bought' | 'cooked';
  grams: number;
  is_default?: boolean;
  pair_key?: string;
};

type Step = {
  instruction: string;
  instruction_am: string;
  duration_minutes?: number | null;
};

type SeedIngredient = {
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

type RecipeLine = {
  ref: string;
  quantity: number;
  unit: string;
  grams_equivalent: number;
  weight_basis: 'edible' | 'as_bought' | 'raw' | 'cooked';
  role?: string;
};

type SeedPrepared = {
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

const REGION = 'Addis Ababa';
const USDA_SOURCE = {
  name: 'USDA FoodData Central',
  ref: 'USDA SR Legacy reference values (seed subset)',
  date: '2026-12-30',
};
const CALC_SOURCE = {
  name: 'Calculated from recipe ingredients (see ingredient source trace)',
  ref: 'HAIIL recipe calculation engine',
  date: '2026-12-30',
};
const PRICE_SOURCE =
  'HAIIL sample estimate - Addis Ababa market, Dec 2026 (verify before production)';
const FINAL_WEIGHT_SOURCE =
  'HAIIL sample kitchen batch measurement, Dec 2026 (verify with scale)';
const TAG_SOURCE = 'Seed dataset tag review, Dec 2026';
const YIELD_SOURCE = 'HAIIL sample cooked yield, Dec 2026 (verify with scale)';

const ingredients: SeedIngredient[] = [
  {
    key: 'rice_raw',
    name: 'Rice, white, long-grain, raw',
    name_am: 'ጥሬ ሩዝ',
    category: 'Grains & Starches',
    description: 'Raw long-grain white rice; rinse before cooking.',
    description_am: 'ጥሬ ነጭ ሩዝ፤ ከማብሰል በፊት ያጠቡት።',
    macros: {
      calories_kcal: 365,
      protein_g: 7.13,
      carbs_g: 80.13,
      fat_g: 0.66,
      fiber_g: 1.3,
      sugar_g: 0.12,
      saturated_fat_g: 0.18,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 5,
      potassium_mg: 115,
      calcium_mg: 28,
      iron_mg: 4.31,
      magnesium_mg: 25,
      zinc_mg: 1.09,
      phosphorus_mg: 115,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 231,
    },
    portions: [
      { name: '100 g raw', name_am: '100 ግራም ጥሬ', type: 'edible', grams: 100, is_default: true, pair_key: 'rice_100' },
      { name: '1 cup raw', name_am: '1 ኩባያ ጥሬ', type: 'edible', grams: 185 },
      { name: '100 g raw, as bought', name_am: '100 ግራም ጥሬ (የተገዛ)', type: 'as_bought', grams: 100, pair_key: 'rice_100' },
    ],
    price_per_kg: 180,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_white'],
  },
  {
    key: 'onion_raw',
    name: 'Onion, raw',
    name_am: 'ሽንኩርት',
    category: 'Vegetables',
    description: 'Fresh onion; peel and chop before cooking.',
    description_am: 'ትኩስ ሽንኩርት፤ ከማብሰል በፊት አጥፍተው ይከርክሙ።',
    macros: {
      calories_kcal: 40,
      protein_g: 1.1,
      carbs_g: 9.34,
      fat_g: 0.1,
      fiber_g: 1.7,
      sugar_g: 4.24,
      saturated_fat_g: 0.042,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 4,
      potassium_mg: 146,
      calcium_mg: 23,
      iron_mg: 0.21,
      magnesium_mg: 10,
      zinc_mg: 0.17,
      phosphorus_mg: 29,
      vitamin_a_mcg: 1,
      vitamin_c_mg: 7.4,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 19,
    },
    portions: [
      { name: '1 medium onion, chopped', name_am: '1 መካከለኛ ሽንኩርት (የተከረከመ)', type: 'edible', grams: 110, is_default: true, pair_key: 'onion_medium' },
      { name: '1 medium onion, as bought', name_am: '1 መካከለኛ ሽንኩርት (የተገዛ)', type: 'as_bought', grams: 150, pair_key: 'onion_medium' },
    ],
    price_per_kg: 60,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_white'],
  },
  {
    key: 'carrot_raw',
    name: 'Carrot, raw',
    name_am: 'ካሮት',
    category: 'Vegetables',
    description: 'Fresh carrot; peel and dice before cooking.',
    description_am: 'ትኩስ ካሮት፤ አጥፍተው በትንሹ ይቅርጡ።',
    macros: {
      calories_kcal: 41,
      protein_g: 0.93,
      carbs_g: 9.58,
      fat_g: 0.24,
      fiber_g: 2.8,
      sugar_g: 4.74,
      saturated_fat_g: 0.037,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 69,
      potassium_mg: 320,
      calcium_mg: 33,
      iron_mg: 0.3,
      magnesium_mg: 12,
      zinc_mg: 0.24,
      phosphorus_mg: 35,
      vitamin_a_mcg: 835,
      vitamin_c_mg: 5.9,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 19,
    },
    portions: [
      { name: '1 medium carrot, peeled', name_am: '1 መካከለኛ ካሮት (የተጣራ)', type: 'edible', grams: 61, is_default: true, pair_key: 'carrot_medium' },
      { name: '1 medium carrot, as bought', name_am: '1 መካከለኛ ካሮት (የተገዛ)', type: 'as_bought', grams: 73, pair_key: 'carrot_medium' },
    ],
    price_per_kg: 80,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_orange'],
  },
  {
    key: 'tomato_raw',
    name: 'Tomato, red, ripe, raw',
    name_am: 'ቲማቲም',
    category: 'Vegetables',
    description: 'Ripe red tomato; wash and chop before cooking.',
    description_am: 'የበሰለ ቀይ ቲማቲም፤ አጥበው ይከርክሙ።',
    macros: {
      calories_kcal: 18,
      protein_g: 0.88,
      carbs_g: 3.89,
      fat_g: 0.2,
      fiber_g: 1.2,
      sugar_g: 2.63,
      saturated_fat_g: 0.028,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 5,
      potassium_mg: 237,
      calcium_mg: 10,
      iron_mg: 0.27,
      magnesium_mg: 11,
      zinc_mg: 0.17,
      phosphorus_mg: 24,
      vitamin_a_mcg: 42,
      vitamin_c_mg: 13.7,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 15,
    },
    portions: [
      { name: '1 medium tomato', name_am: '1 መካከለኛ ቲማቲም', type: 'edible', grams: 123, is_default: true, pair_key: 'tomato_medium' },
      { name: '1 medium tomato, as bought', name_am: '1 መካከለኛ ቲማቲም (የተገዛ)', type: 'as_bought', grams: 140, pair_key: 'tomato_medium' },
    ],
    price_per_kg: 70,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_red'],
  },
  {
    key: 'oil',
    name: 'Vegetable oil',
    name_am: 'የአትክልት ዘይት',
    category: 'Fats & Oils',
    description: 'Sunflower/vegetable cooking oil.',
    description_am: 'የሶላር/የአትክልት የማብሰያ ዘይት።',
    macros: {
      calories_kcal: 884,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 100,
      fiber_g: 0,
      sugar_g: 0,
      saturated_fat_g: 10.3,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 0,
      potassium_mg: 0,
      calcium_mg: 0,
      iron_mg: 0,
      magnesium_mg: 0,
      zinc_mg: 0,
      phosphorus_mg: 0,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 0,
    },
    portions: [
      { name: '1 tbsp', name_am: '1 የሾርባ ክምር', type: 'edible', grams: 13.6, is_default: true, pair_key: 'oil_tbsp' },
      { name: '1 tbsp, as bought', name_am: '1 የሾርባ ክምር (የተገዛ)', type: 'as_bought', grams: 13.6, pair_key: 'oil_tbsp' },
    ],
    price_per_kg: 450,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_yellow'],
  },
  {
    key: 'salt',
    name: 'Salt, table',
    name_am: 'የጠረጴዛ ጨው',
    category: 'Seasonings',
    description: 'Iodized table salt.',
    description_am: 'የጠረጴዛ ጨው።',
    macros: {
      calories_kcal: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
      sugar_g: 0,
      saturated_fat_g: 0,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 38758,
      potassium_mg: 8,
      calcium_mg: 24,
      iron_mg: 0.33,
      magnesium_mg: 1,
      zinc_mg: 0.1,
      phosphorus_mg: 0,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 0,
    },
    portions: [
      { name: '1 pinch', name_am: '1 ነክሶ', type: 'edible', grams: 0.5, is_default: true, pair_key: 'salt_pinch' },
      { name: '1 pinch, as bought', name_am: '1 ነክሶ (የተገዛ)', type: 'as_bought', grams: 0.5, pair_key: 'salt_pinch' },
    ],
    price_per_kg: 30,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    color_tags: ['color_white'],
  },
  {
    key: 'avocado',
    name: 'Avocado, Hass, raw',
    name_am: 'አቮካዶ (ሃስ)',
    category: 'Vegetables',
    description: 'Ripe Hass avocado; peel and slice. Serve raw.',
    description_am: 'የበሰለ አቮካዶ፤ ልጫልች አድርገው ጥሬውን ያቅርቡ።',
    macros: {
      calories_kcal: 160,
      protein_g: 2,
      carbs_g: 8.52,
      fat_g: 14.66,
      fiber_g: 6.7,
      sugar_g: 0.66,
      saturated_fat_g: 2.13,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 7,
      potassium_mg: 485,
      calcium_mg: 12,
      iron_mg: 0.55,
      magnesium_mg: 29,
      zinc_mg: 0.64,
      phosphorus_mg: 52,
      vitamin_a_mcg: 7,
      vitamin_c_mg: 10,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 81,
    },
    portions: [
      { name: '½ avocado, flesh', name_am: '½ አቮካዶ', type: 'edible', grams: 70, is_default: true, pair_key: 'avocado_half' },
      { name: '½ avocado, as bought', name_am: '½ አቮካዶ (የተገዛ)', type: 'as_bought', grams: 100, pair_key: 'avocado_half' },
      { name: '1 cup, cubed', name_am: '1 ኩባያ (የተቀላቀለ)', type: 'edible', grams: 150 },
    ],
    price_per_kg: 180,
    verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
    extra_tags: ['suggestion_addon'],
    color_tags: ['color_green'],
  },
  {
    key: 'egg',
    name: 'Egg, whole, boiled',
    name_am: 'የበሰለ እንቁላል',
    category: 'Protein Foods',
    description: 'Hard-boiled egg, peeled; halve or chop to serve.',
    description_am: 'የበሰለ እንቁላል፤ ልጣጭ አድርገው ያቅርቡ።',
    macros: {
      calories_kcal: 155,
      protein_g: 12.58,
      carbs_g: 1.12,
      fat_g: 10.61,
      fiber_g: 0,
      sugar_g: 1.12,
      saturated_fat_g: 3.267,
      trans_fat_g: 0,
      cholesterol_mg: 373,
    },
    micros: {
      sodium_mg: 124,
      potassium_mg: 126,
      calcium_mg: 50,
      iron_mg: 1.19,
      magnesium_mg: 10,
      zinc_mg: 1.05,
      phosphorus_mg: 172,
      vitamin_a_mcg: 149,
      vitamin_c_mg: 0,
      vitamin_d_iu: 87,
      vitamin_b12_mcg: 1.11,
      folate_mcg: 44,
    },
    portions: [
      { name: '1 egg, peeled', name_am: '1 እንቁላል (የተጣለ)', type: 'edible', grams: 50, is_default: true, pair_key: 'egg_one' },
      { name: '1 egg, as bought (shell)', name_am: '1 እንቁላል (ከቅርፊቱ)', type: 'as_bought', grams: 56, pair_key: 'egg_one' },
    ],
    price_per_kg: 500,
    allergens: ['egg'],
    verified_tags: ['gluten_free'],
    extra_tags: ['suggestion_addon'],
    color_tags: ['color_yellow'],
  },
  {
    key: 'beef_roasted',
    name: 'Beef, roasted',
    name_am: 'የተጠበሰ የበሬ ሥጋ',
    category: 'Protein Foods',
    description: 'Lean roasted beef, sliced; serve warm or at room temperature.',
    description_am: 'የተጠበሰ የበሬ ሥጋ፤ ቀጭን ቁርጥራጭ አድርገው ያቅርቡ።',
    macros: {
      calories_kcal: 201,
      protein_g: 29.2,
      carbs_g: 0,
      fat_g: 8.7,
      fiber_g: 0,
      sugar_g: 0,
      saturated_fat_g: 3.4,
      trans_fat_g: 0.3,
      cholesterol_mg: 86,
    },
    micros: {
      sodium_mg: 60,
      potassium_mg: 318,
      calcium_mg: 14,
      iron_mg: 2.4,
      magnesium_mg: 22,
      zinc_mg: 6,
      phosphorus_mg: 210,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 7,
      vitamin_b12_mcg: 2.4,
      folate_mcg: 8,
    },
    portions: [
      { name: '75 g roasted serving', name_am: '75 ግራም የተጠበሰ', type: 'edible', grams: 75, is_default: true, pair_key: 'beef_serving' },
      { name: '107 g raw, as bought', name_am: '107 ግራም ጥሬ (የተገዛ)', type: 'as_bought', grams: 107.25, pair_key: 'beef_serving' },
    ],
    price_per_kg: 1200,
    verified_tags: ['gluten_free'],
    extra_tags: ['suggestion_addon'],
    color_tags: ['color_brown'],
    cooked_yield_factor: 0.7,
    cooked_yield_source: YIELD_SOURCE,
  },
  {
    key: 'macaroni_raw',
    name: 'Macaroni, dry, enriched',
    name_am: 'ማካሮኒ (ደረቅ)',
    category: 'Grains & Starches',
    description: 'Dry enriched macaroni; boil in salted water before serving.',
    description_am: 'ደረቅ ማካሮኒ፤ በጨው ውሃ አብስለው ያቅርቡ።',
    macros: {
      calories_kcal: 371,
      protein_g: 13.04,
      carbs_g: 74.67,
      fat_g: 1.51,
      fiber_g: 3.2,
      sugar_g: 2.67,
      saturated_fat_g: 0.277,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 6,
      potassium_mg: 223,
      calcium_mg: 21,
      iron_mg: 3.63,
      magnesium_mg: 53,
      zinc_mg: 1.31,
      phosphorus_mg: 189,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 241,
    },
    portions: [
      { name: '100 g dry', name_am: '100 ግራም ደረቅ', type: 'edible', grams: 100, is_default: true, pair_key: 'macaroni_100' },
      { name: '100 g dry, as bought', name_am: '100 ግራም ደረቅ (የተገዛ)', type: 'as_bought', grams: 100, pair_key: 'macaroni_100' },
    ],
    price_per_kg: 150,
    allergens: ['gluten'],
    verified_tags: ['vegan', 'fasting_friendly'],
    color_tags: ['color_yellow'],
  },
];

const prepared: SeedPrepared[] = [
  {
    key: 'rice_base',
    name: 'Spiced Rice with Onion & Carrot',
    name_am: 'በሽንኩርትና ካሮት የተዘጋጀ ሩዝ',
    category: 'Prepared Foods',
    description:
      'Cooked long-grain rice sautéed with onion, carrot and a little oil. Prepared in bulk; serve 180 g per bowl.',
    description_am:
      'በሽንኩርት፣ ካሮትና በትንሽ ዘይት የተዘጋጀ የበሰለ ሩዝ። ለአንድ ሳህን 180 ግራም።',
    servings: 2,
    final_weight_g: 360,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 10,
    cook_time_min: 25,
    difficulty: 'easy',
    lines: [
      { ref: 'rice_raw', quantity: 100, unit: 'g', grams_equivalent: 100, weight_basis: 'edible', role: 'base' },
      { ref: 'onion_raw', quantity: 40, unit: 'g', grams_equivalent: 40, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'carrot_raw', quantity: 30, unit: 'g', grams_equivalent: 30, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'oil', quantity: 10, unit: 'g', grams_equivalent: 10, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 2, unit: 'g', grams_equivalent: 2, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Rinse the rice in cold water until the water runs mostly clear; drain.',
        instruction_am: 'ሩዙን በቀዝቃዛ ውሃ ውሃው ጠራ እስኪሆን ድረስ ያጠቡ፤ ከዚያ ያጠፉ።',
        duration_minutes: 3,
      },
      {
        instruction: 'Peel and finely chop the onion; peel and dice the carrot.',
        instruction_am: 'ሽንኩርቱን አጥፍተው በጥሩ ይከርክሙ፤ ካሮቱንም አጥፍተው በትንሹ ይቅርጡ።',
        duration_minutes: 5,
      },
      {
        instruction: 'Heat the oil in a pot over medium heat. Sauté the onion until soft, then add the carrot and cook for 2 minutes.',
        instruction_am: 'ዘይቱን በድስት በመካከለኛ እሳት ያሞቁ። ሽንኩርቱን እስኪለሰልስ ይቅበሩ፣ ከዚያ ካሮቱን ጨምረው 2 ደቂቃ ያብስሉ።',
        duration_minutes: 5,
      },
      {
        instruction: 'Add the drained rice, salt and 220 ml water. Bring to a boil, cover, and cook on low heat for 18–20 minutes.',
        instruction_am: 'የተጠፋውን ሩዝ፣ ጨውና 220 ሚሊ ሊትር ውሃ ጨምሩ። እንዲፈላ አድርገው ክደን በዝቅተኛ እሳት 18–20 ደቂቃ ያብስሉ።',
        duration_minutes: 20,
      },
      {
        instruction: 'Rest covered for 5 minutes, fluff with a fork, and weigh the cooked batch (sample target 360 g).',
        instruction_am: 'ክደን 5 ደቂቃ ያሳርፉ፣ በሹካ ያለዝት አድርገው የበሰለውን ሙሉ ሚዛን ይለኩ (ናሙና ግብ 360 ግራም)።',
        duration_minutes: 5,
      },
    ],
    portions: [
      { name: '1 serving (180 g cooked)', name_am: '1 ክፍል (180 ግራም የበሰለ)', type: 'edible', grams: 180, is_default: true },
    ],
  },
  {
    key: 'macaroni_base',
    name: 'Macaroni with Tomato & Onion',
    name_am: 'በቲማቲምና በሽንኩርት የተዘጋጀ ማካሮኒ',
    category: 'Prepared Foods',
    description:
      'Cooked macaroni tossed with tomato, onion and oil. Prepared in bulk; serve 140 g per bowl.',
    description_am:
      'በቲማቲም፣ ሽንኩርትና በዘይት የተዘጋጀ ማካሮኒ። ለአንድ ሳህን 140 ግራም።',
    servings: 2,
    final_weight_g: 280,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 8,
    cook_time_min: 15,
    difficulty: 'easy',
    lines: [
      { ref: 'macaroni_raw', quantity: 80, unit: 'g', grams_equivalent: 80, weight_basis: 'edible', role: 'base' },
      { ref: 'tomato_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'onion_raw', quantity: 30, unit: 'g', grams_equivalent: 30, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'oil', quantity: 8, unit: 'g', grams_equivalent: 8, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 2, unit: 'g', grams_equivalent: 2, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Boil the macaroni in salted water until al dente; drain.',
        instruction_am: 'ማካሮኒውን በጨው ውሃ እስኪበስል ድረስ አብስለው ያጠፉ።',
        duration_minutes: 10,
      },
      {
        instruction: 'Chop the tomato and onion. Heat the oil in a pan and sauté the onion until soft.',
        instruction_am: 'ቲማቲሙንና ሽንኩርቱን ይከርክሙ። ዘይቱን በመጥበሻ ያሞቁና ሽንኩርቱን እስኪለሰልስ ይቅበሩ።',
        duration_minutes: 5,
      },
      {
        instruction: 'Add the tomato and salt; cook for 4 minutes until saucy.',
        instruction_am: 'ቲማቲሙንና ጨው ጨምረው 4 ደቂቃ እስኪበስል ያብስሉ።',
        duration_minutes: 4,
      },
      {
        instruction: 'Toss the drained macaroni through the sauce and weigh the cooked batch (sample target 280 g).',
        instruction_am: 'የተጠፋውን ማካሮኒ ከሾርባው ጋር ያቀላቅሉና የበሰለውን ሙሉ ሚዛን ይለኩ (ናሙና ግብ 280 ግራም)።',
        duration_minutes: 2,
      },
    ],
    portions: [
      { name: '1 serving (140 g cooked)', name_am: '1 ክፍል (140 ግራም የበሰለ)', type: 'edible', grams: 140, is_default: true },
    ],
  },
];

// Expanded versatile raw foods + cooked dishes for real meal variety.
const allIngredients: SeedIngredient[] = [
  ...ingredients,
  ...vegetableIngredients,
  ...fruitIngredients,
  ...grainRootLegumeNutIngredients,
  ...proteinDairyFatSpiceIngredients,
];
const allPrepared: SeedPrepared[] = [
  ...prepared,
  ...ethiopianDishes,
  ...modernDishes,
];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  const seedNames = [...allIngredients, ...allPrepared].map((item) => item.name);

  try {
    await client.query('BEGIN');

    // Rerunnable: remove only the sample foods; related rows cascade.
    await client.query('DELETE FROM foods WHERE name = ANY($1::text[])', [seedNames]);

    const categoryIds = new Map<string, string>();
    const ensureCategory = async (name: string): Promise<string> => {
      const existing = categoryIds.get(name);
      if (existing) return existing;
      const found = await client.query(
        'SELECT category_id FROM food_categories WHERE name = $1 LIMIT 1',
        [name],
      );
      let id: string;
      if (found.rows.length > 0) {
        id = found.rows[0].category_id;
      } else {
        const inserted = await client.query(
          'INSERT INTO food_categories (name, level) VALUES ($1, 1) RETURNING category_id',
          [name],
        );
        id = inserted.rows[0].category_id;
      }
      categoryIds.set(name, id);
      return id;
    };

    const tagIds = new Map<string, string>();
    const ensureTag = async (name: string): Promise<string> => {
      const existing = tagIds.get(name);
      if (existing) return existing;
      const res = await client.query(
        `INSERT INTO food_tags (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING tag_id`,
        [name],
      );
      const id = res.rows[0].tag_id;
      tagIds.set(name, id);
      return id;
    };

    const allergenIds = new Map<string, string>();
    const ensureAllergen = async (name: string): Promise<string> => {
      const existing = allergenIds.get(name);
      if (existing) return existing;
      const res = await client.query(
        `INSERT INTO allergens (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING allergen_id`,
        [name],
      );
      const id = res.rows[0].allergen_id;
      allergenIds.set(name, id);
      return id;
    };

    const addTag = async (
      foodId: string,
      tagName: string,
      verified: boolean,
    ) => {
      const tagId = await ensureTag(tagName);
      await client.query(
        `INSERT INTO food_tag_map
           (food_id, tag_id, is_verified, verified_source, verified_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (food_id, tag_id) DO UPDATE
           SET is_verified = EXCLUDED.is_verified,
               verified_source = EXCLUDED.verified_source,
               verified_at = EXCLUDED.verified_at`,
        [
          foodId,
          tagId,
          verified,
          verified ? TAG_SOURCE : null,
          verified ? new Date() : null,
        ],
      );
    };

    const insertPortion = async (foodId: string, portion: Portion) => {
      await client.query(
        `INSERT INTO food_portions
           (food_id, portion_name, portion_name_am, portion_type, pair_key,
            grams_equivalent, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          foodId,
          portion.name,
          portion.name_am ?? null,
          portion.type,
          portion.pair_key ?? null,
          portion.grams,
          portion.is_default === true,
        ],
      );
    };

    const insertSourceRows = async (
      foodId: string,
      source: { name: string; ref: string; date: string },
    ) => {
      for (const group of ['macros', 'micros']) {
        await client.query(
          `INSERT INTO food_nutrient_sources
             (food_id, nutrient_group, source_name, source_ref, source_date)
           VALUES ($1, $2, $3, $4, $5)`,
          [foodId, group, source.name, source.ref, source.date],
        );
      }
    };

    const foodIds = new Map<string, string>();

    // 1. Ingredients (direct per-100 g values).
    for (const item of allIngredients) {
      const categoryId = await ensureCategory(item.category);
      const inserted = await client.query(
        `INSERT INTO foods
           (name, name_am, description, description_am, food_culture, food_type,
            category_id, is_recipe, is_active, cooked_yield_factor,
            cooked_yield_source)
         VALUES ($1, $2, $3, $4, 'ethiopian', 'ingredient', $5, false, true, $6, $7)
         RETURNING food_id`,
        [
          item.name,
          item.name_am,
          item.description,
          item.description_am,
          categoryId,
          item.cooked_yield_factor ?? null,
          item.cooked_yield_source ?? null,
        ],
      );
      const foodId = inserted.rows[0].food_id;
      foodIds.set(item.key, foodId);

      const macroKeys = Object.keys(item.macros);
      await client.query(
        `INSERT INTO food_macronutrients (food_id, ${macroKeys.join(', ')})
         VALUES ($1, ${macroKeys.map((_, i) => `$${i + 2}`).join(', ')})`,
        [foodId, ...macroKeys.map((k) => (item.macros as any)[k])],
      );

      const microKeys = Object.keys(item.micros);
      await client.query(
        `INSERT INTO food_micronutrients (food_id, ${microKeys.join(', ')})
         VALUES ($1, ${microKeys.map((_, i) => `$${i + 2}`).join(', ')})`,
        [foodId, ...microKeys.map((k) => (item.micros as any)[k])],
      );

      await insertSourceRows(foodId, item.source ?? USDA_SOURCE);

      for (const portion of item.portions) {
        await insertPortion(foodId, portion);
      }

      await client.query(
        `INSERT INTO food_prices
           (food_id, region, avg_price_per_kg, source, last_updated)
         VALUES ($1, $2, $3, $4, CURRENT_DATE)`,
        [foodId, REGION, item.price_per_kg, PRICE_SOURCE],
      );

      for (const allergen of item.allergens ?? []) {
        const allergenId = await ensureAllergen(allergen);
        await client.query(
          'INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1, $2)',
          [foodId, allergenId],
        );
      }

      for (const tag of item.verified_tags) await addTag(foodId, tag, true);
      for (const tag of item.extra_tags ?? []) await addTag(foodId, tag, false);
      for (const tag of item.color_tags ?? []) await addTag(foodId, tag, false);
    }

    // 2. Prepared foods with recipes.
    for (const item of allPrepared) {
      const categoryId = await ensureCategory(item.category);
      const inserted = await client.query(
        `INSERT INTO foods
           (name, name_am, description, description_am, food_culture, food_type,
            category_id, is_recipe, is_active)
         VALUES ($1, $2, $3, $4, 'ethiopian', 'prepared_food', $5, true, true)
         RETURNING food_id`,
        [
          item.name,
          item.name_am,
          item.description,
          item.description_am,
          categoryId,
        ],
      );
      const foodId = inserted.rows[0].food_id;
      foodIds.set(item.key, foodId);

      await insertSourceRows(foodId, CALC_SOURCE);

      for (const portion of item.portions) {
        await insertPortion(foodId, portion);
      }

      const recipeRow = await client.query(
        `INSERT INTO recipes
           (food_id, servings, prep_time_min, cook_time_min, difficulty,
            final_weight_g, final_weight_source)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING recipe_id`,
        [
          foodId,
          item.servings,
          item.prep_time_min,
          item.cook_time_min,
          item.difficulty,
          item.final_weight_g,
          item.final_weight_source,
        ],
      );
      const recipeId = recipeRow.rows[0].recipe_id;

      for (const line of item.lines) {
        const refFoodId = foodIds.get(line.ref);
        if (!refFoodId) {
          throw new Error(`Unknown seed ingredient reference "${line.ref}"`);
        }
        await client.query(
          `INSERT INTO recipe_ingredients
             (recipe_id, food_id, quantity, unit, grams_equivalent, weight_basis, role)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            recipeId,
            refFoodId,
            line.quantity,
            line.unit,
            line.grams_equivalent,
            line.weight_basis,
            line.role ?? null,
          ],
        );
      }

      let stepNumber = 1;
      for (const step of item.steps) {
        await client.query(
          `INSERT INTO recipe_steps
             (recipe_id, step_number, instruction, instruction_am, duration_minutes)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            recipeId,
            stepNumber++,
            step.instruction,
            step.instruction_am,
            step.duration_minutes ?? null,
          ],
        );
      }
    }

    await client.query('COMMIT');
    console.log(
      `Seeded ${allIngredients.length} ingredients and ${allPrepared.length} cooked prepared foods.`,
    );
    console.log(
      'Next: npm run nutrition:calculate -- --region="Addis Ababa" --write',
    );
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
