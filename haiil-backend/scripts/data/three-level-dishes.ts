// Three-level nutrition seed data for the approved mini-catalog:
//   ingredients -> cooked/prepared bases -> 3 dishes.
//
// Source rules:
//  - Every new ingredient stores an explicit FDC/NDB source reference.
//  - Injera uses the official FDC Survey entry "Injera, Ethiopian bread",
//    whose input formula is buckwheat flour + honey (not teff). It is kept as
//    an explicitly labelled proxy/unverified-for-teff source.
//  - Shiro powder has no exact official source in the local references; its
//    row uses USDA chickpea flour (besan) as an explicit PROXY/UNVERIFIED
//    source and is never presented as verified shiro-powder analysis.
//  - All service weights are prototype estimates, not scale measurements.
//  - All prices are Addis Ababa sample estimates and are marked as such.
//  - New dishes and prepared bases start inactive until tasted/approved.

export type MacroValues = {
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

export type MicroValues = {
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

export type PortionSpec = {
  name: string;
  nameAm: string;
  type: 'edible' | 'as_bought' | 'cooked';
  grams: number;
  isDefault?: boolean;
  pairKey?: string;
};

export type StepSpec = {
  instruction: string;
  instructionAm: string;
  durationMinutes?: number | null;
};

export type IngredientSeed = {
  key: string;
  name: string;
  nameAm: string;
  category: string;
  description: string;
  descriptionAm: string;
  macros: MacroValues;
  micros: MicroValues;
  portions: PortionSpec[];
  pricePerKg: number;
  allergens?: string[];
  verifiedTags: string[];
  colorTags: string[];
  sourceName: string;
  sourceRef: string;
  sourceDate: string;
};

export type RecipeLineSpec = {
  refName: string;
  quantity: number;
  unit: string;
  gramsEquivalent: number;
  weightBasis: 'edible' | 'as_bought' | 'raw' | 'cooked';
  role?: string;
};

export type RecipeFoodSeed = {
  key: string;
  name: string;
  nameAm: string;
  category: string;
  description: string;
  descriptionAm: string;
  foodType: 'prepared_food' | 'dish';
  mealType: string;
  isActive: false;
  servings: number;
  finalWeightG: number;
  finalWeightSource: string;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  difficulty: string;
  portions: PortionSpec[];
  lines: RecipeLineSpec[];
  steps: StepSpec[];
};

export const SOURCE_DATE = '2026-12-30';
export const REGION = 'Addis Ababa';
export const SEED_MARKER_PREFIX = 'seed:three-level-v1/';
export const PRICE_SOURCE =
  'HAIIL sample estimate - Addis Ababa market, Dec 2026 (VERIFY before production)';
export const FINAL_WEIGHT_SOURCE =
  'ESTIMATE (UNVERIFIED): HAIIL prototype serving estimate, Dec 2026 - not weighed on a scale';
export const CALC_SOURCE = {
  name: 'HAIIL recipe calculation engine (ingredient source trace)',
  ref: 'HAIIL recipe calculation engine',
  date: SOURCE_DATE,
};
export const TAG_SOURCE = 'Seed source review, Dec 2026';

const FDC_INJERA_DATE = 'Published 2024-10-31; accessed 2026-12-30';
const FDC_SR_DATE = 'Published 2019-04-01; accessed 2026-12-30';

export const newIngredients: IngredientSeed[] = [
  {
    key: 'injera_ethiopian',
    name: 'Injera, Ethiopian bread',
    nameAm: 'እንጀራ',
    category: 'Grains & Starches',
    description:
      'Ethiopian injera. Source is USDA FDC Survey "Injera, Ethiopian bread"; its input formula uses buckwheat flour and honey (not teff), so it is a labelled proxy for teff injera.',
    descriptionAm:
      'የኢትዮጵያ እንጀራ። የንጥረ ነገር መረጃው ከUSDA FDC Survey "Injera, Ethiopian bread" የተወሰደ ሲሆን የዚያ መረጃ ውህድ ከሽማትና ከማር እንጂ ከጤፍ አይደለም፤ ስለዚህ ለጤፍ እንጀራ የጊዜያዊ ግምት (proxy) ነው።',
    macros: {
      calories_kcal: 93,
      protein_g: 2.55,
      carbs_g: 19.4,
      fat_g: 0.68,
      fiber_g: 2.8,
      sugar_g: 1.03,
      saturated_fat_g: 0.177,
      trans_fat_g: null,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 226,
      potassium_mg: 102,
      calcium_mg: 11,
      iron_mg: 0.98,
      magnesium_mg: 43,
      zinc_mg: 0.51,
      phosphorus_mg: 75,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 29,
    },
    portions: [
      {
        name: '1 injera (12" dia)',
        nameAm: '1 እንጀራ (12 ኢንች)',
        type: 'edible',
        grams: 127,
        isDefault: true,
        pairKey: 'injera_one',
      },
      {
        name: '1 injera (12" dia, as bought)',
        nameAm: '1 እንጀራ (12 ኢንች፣ እንደተገዛ)',
        type: 'as_bought',
        grams: 127,
        pairKey: 'injera_one',
      },
      {
        name: '100 g injera',
        nameAm: '100 ግ እንጀራ',
        type: 'edible',
        grams: 100,
      },
      {
        name: '1 cup injera pieces',
        nameAm: '1 ኩባያ የተቀደደ እንጀራ',
        type: 'edible',
        grams: 68,
      },
    ],
    pricePerKg: 200,
    verifiedTags: [],
    colorTags: ['color_beige'],
    sourceName:
      'USDA FDC Survey (FNDDS) - PROXY/UNVERIFIED for teff injera (formula uses buckwheat + honey)',
    sourceRef:
      'FDC Survey 2707796 (51807000) "Injera, Ethiopian bread"; https://fdc.nal.usda.gov/food-details/2707796/nutrients',
    sourceDate: FDC_INJERA_DATE,
  },
  {
    key: 'shiro_powder',
    name: 'Shiro powder',
    nameAm: 'የሽሮ ዱቄት',
    category: 'Legumes',
    description:
      'Roasted legume flour used to make shiro wot. Nutrition currently uses a USDA chickpea-flour proxy and is UNVERIFIED for Ethiopian shiro powder.',
    descriptionAm:
      'ለሽሮ ወጥ የሚያገለግል የዱቄት ዓይነት። የንጥረ ነገር መረጃው የቼክፒ ዱቄት ግምት (proxy) ሲሆን ለሽሮ ዱቄት ያልተረጋገጠ ነው።',
    macros: {
      calories_kcal: 387,
      protein_g: 22.4,
      carbs_g: 57.8,
      fat_g: 6.69,
      fiber_g: 10.8,
      sugar_g: 10.8,
      saturated_fat_g: 0.693,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 64,
      potassium_mg: 846,
      calcium_mg: 45,
      iron_mg: 4.86,
      magnesium_mg: 166,
      zinc_mg: 2.81,
      phosphorus_mg: 318,
      vitamin_a_mcg: 2,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 437,
    },
    portions: [
      {
        name: '100 g shiro powder',
        nameAm: '100 ግ የሽሮ ዱቄት',
        type: 'edible',
        grams: 100,
        isDefault: true,
        pairKey: 'shiro_powder_100',
      },
      {
        name: '100 g shiro powder, as bought',
        nameAm: '100 ግ የሽሮ ዱቄት (እንደተገዛ)',
        type: 'as_bought',
        grams: 100,
        pairKey: 'shiro_powder_100',
      },
      {
        name: '1 cup chickpea-flour proxy',
        nameAm: '1 ኩባያ የቼክፒ ዱቄት ግምት',
        type: 'edible',
        grams: 92,
      },
      {
        name: '1 tbsp shiro powder (approx., 1/16 cup)',
        nameAm: '1 ጠረጴዛ ማንኪያ የሽሮ ዱቄት (ግምት)',
        type: 'edible',
        grams: 5.8,
      },
    ],
    pricePerKg: 180,
    verifiedTags: ['vegan', 'fasting_friendly'],
    colorTags: ['color_beige'],
    sourceName:
      'USDA FDC SR Legacy NDB 16157 - PROXY/UNVERIFIED for shiro powder',
    sourceRef:
      'PROXY/UNVERIFIED: USDA SR Legacy NDB 16157 (FDC 174288) "Chickpea flour (besan)"; https://fdc.nal.usda.gov/food-details/174288/nutrients',
    sourceDate: FDC_SR_DATE,
  },
  {
    key: 'bulgur_dry',
    name: 'Cracked wheat (bulgur), dry',
    nameAm: 'የተፈጨ ስንዴ (ቡልጉር)',
    category: 'Grains & Starches',
    description:
      'Dry cracked wheat (bulgur); cooked with milk and butter to make Ethiopian kinche.',
    descriptionAm:
      'ደረቅ የተፈጨ ስንዴ (ቡልጉር)፤ ከወተትና ከቅቤ ጋር በመቀላቀል ቂንጬ ይሠራል።',
    macros: {
      calories_kcal: 342,
      protein_g: 12.3,
      carbs_g: 75.9,
      fat_g: 1.33,
      fiber_g: 12.5,
      sugar_g: 0.41,
      saturated_fat_g: 0.232,
      trans_fat_g: null,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 17,
      potassium_mg: 410,
      calcium_mg: 35,
      iron_mg: 2.46,
      magnesium_mg: 164,
      zinc_mg: 1.93,
      phosphorus_mg: 300,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 27,
    },
    portions: [
      {
        name: '100 g dry bulgur',
        nameAm: '100 ግ ደረቅ ቡልጉር',
        type: 'edible',
        grams: 100,
        isDefault: true,
        pairKey: 'bulgur_dry_100',
      },
      {
        name: '100 g dry bulgur, as bought',
        nameAm: '100 ግ ደረቅ ቡልጉር (እንደተገዛ)',
        type: 'as_bought',
        grams: 100,
        pairKey: 'bulgur_dry_100',
      },
      {
        name: '1 cup dry bulgur',
        nameAm: '1 ኩባያ ደረቅ ቡልጉር',
        type: 'edible',
        grams: 140,
      },
      {
        name: '1 tbsp dry bulgur (approx., 1/16 cup)',
        nameAm: '1 ጠረጴዛ ማንኪያ ደረቅ ቡልጉር (ግምት)',
        type: 'edible',
        grams: 8.8,
      },
    ],
    pricePerKg: 120,
    allergens: ['gluten'],
    verifiedTags: ['vegan', 'fasting_friendly'],
    colorTags: ['color_brown'],
    sourceName: 'USDA FoodData Central (SR Legacy)',
    sourceRef:
      'USDA SR Legacy NDB 20012 (FDC 170688) "Bulgur, dry"; https://fdc.nal.usda.gov/food-details/170688/nutrients',
    sourceDate: FDC_SR_DATE,
  },
  {
    key: 'butter_salted',
    name: 'Butter, salted',
    nameAm: 'ቅቤ (ጨው ያለበት)',
    category: 'Fats & Oils',
    description:
      'Salted dairy butter; used to enrich kinche and other cooked dishes.',
    descriptionAm:
      'ጨው ያለበት የወተት ቅቤ፤ ቂንጬንና ሌሎች ምግቦችን ለማበልጸግ ይጠቀማል።',
    macros: {
      calories_kcal: 717,
      protein_g: 0.85,
      carbs_g: 0.06,
      fat_g: 81.1,
      fiber_g: 0,
      sugar_g: 0.06,
      saturated_fat_g: 51.4,
      trans_fat_g: 3.28,
      cholesterol_mg: 215,
    },
    micros: {
      sodium_mg: 643,
      potassium_mg: 24,
      calcium_mg: 24,
      iron_mg: 0.02,
      magnesium_mg: 2,
      zinc_mg: 0.09,
      phosphorus_mg: 24,
      vitamin_a_mcg: 684,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0.17,
      folate_mcg: 3,
    },
    portions: [
      {
        name: '100 g butter',
        nameAm: '100 ግ ቅቤ',
        type: 'edible',
        grams: 100,
        isDefault: true,
        pairKey: 'butter_100',
      },
      {
        name: '100 g butter, as bought',
        nameAm: '100 ግ ቅቤ (እንደተገዛ)',
        type: 'as_bought',
        grams: 100,
        pairKey: 'butter_100',
      },
      {
        name: '1 tbsp butter',
        nameAm: '1 ጠረጴዛ ማንኪያ ቅቤ',
        type: 'edible',
        grams: 14.2,
      },
      {
        name: '1 pat butter',
        nameAm: '1 ትንሽ ቅቤ',
        type: 'edible',
        grams: 5,
      },
    ],
    pricePerKg: 650,
    allergens: ['milk'],
    verifiedTags: ['gluten_free'],
    colorTags: ['color_yellow'],
    sourceName: 'USDA FoodData Central (SR Legacy)',
    sourceRef:
      'USDA SR Legacy NDB 01001 (FDC 173410) "Butter, salted"; https://fdc.nal.usda.gov/food-details/173410/nutrients',
    sourceDate: FDC_SR_DATE,
  },
  {
    key: 'bread_white_commercial',
    name: 'Bread, white, commercially prepared',
    nameAm: 'ነጭ ዳቦ',
    category: 'Grains & Starches',
    description:
      'Commercially prepared white bread (USDA SR Legacy includes soft bread crumbs); requested catalog ingredient and not used by the three seeded dishes.',
    descriptionAm:
      'በንግድ የተዘጋጀ ነጭ ዳቦ፤ በተጠየቀው ዝርዝር ውስጥ ያለና በሦስቱ ምግቦች ያልተጠቀመ ንጥረ ነገር።',
    macros: {
      calories_kcal: 266,
      protein_g: 8.85,
      carbs_g: 49.4,
      fat_g: 3.33,
      fiber_g: 2.7,
      sugar_g: 5.67,
      saturated_fat_g: 0.698,
      trans_fat_g: 0.027,
      cholesterol_mg: 0,
    },
    micros: {
      sodium_mg: 490,
      potassium_mg: 126,
      calcium_mg: 144,
      iron_mg: 3.61,
      magnesium_mg: 23,
      zinc_mg: 0.74,
      phosphorus_mg: 98,
      vitamin_a_mcg: 0,
      vitamin_c_mg: 0,
      vitamin_d_iu: 0,
      vitamin_b12_mcg: 0,
      folate_mcg: 111,
    },
    portions: [
      {
        name: '100 g bread',
        nameAm: '100 ግ ዳቦ',
        type: 'edible',
        grams: 100,
        isDefault: true,
        pairKey: 'bread_100',
      },
      {
        name: '100 g bread, as bought',
        nameAm: '100 ግ ዳቦ (እንደተገዛ)',
        type: 'as_bought',
        grams: 100,
        pairKey: 'bread_100',
      },
      {
        name: '1 slice bread',
        nameAm: '1 ቁራጭ ዳቦ',
        type: 'edible',
        grams: 29,
      },
    ],
    pricePerKg: 100,
    allergens: ['gluten'],
    verifiedTags: [],
    colorTags: ['color_white'],
    sourceName: 'USDA FoodData Central (SR Legacy)',
    sourceRef:
      'USDA SR Legacy NDB 18069 (FDC 174924) "Bread, white, commercially prepared"; https://fdc.nal.usda.gov/food-details/174924/nutrients',
    sourceDate: FDC_SR_DATE,
  },
];

export const newRecipeFoods: RecipeFoodSeed[] = [
  {
    key: 'cooked_macaroni',
    name: 'Cooked macaroni',
    nameAm: 'የበሰለ ማካሮኒ',
    category: 'Prepared Foods',
    description:
      'Plain cooked macaroni base. One estimated 180 g cooked serving from 80 g dry macaroni; final weight is not measured.',
    descriptionAm:
      'ቀላል የበሰለ ማካሮኒ መሠረት። ከ80 ግ ደረቅ ማካሮኒ 180 ግ የበሰለ ድርሻ ግምት፤ ክብደቱ ያልተለካ ነው።',
    foodType: 'prepared_food',
    mealType: 'any',
    isActive: false,
    servings: 1,
    finalWeightG: 180,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 2,
    cookTimeMin: 12,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (180 g cooked, estimated)',
        nameAm: '1 ድርሻ (180 ግ የበሰለ፣ ግምት)',
        type: 'edible',
        grams: 180,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Macaroni, dry, enriched',
        quantity: 80,
        unit: 'g',
        gramsEquivalent: 80,
        weightBasis: 'edible',
        role: 'base',
      },
    ],
    steps: [
      {
        instruction: 'Bring a pot of water to a boil and add the dry macaroni.',
        instructionAm: 'በድስት ውስጥ ውሃ አፍልቶ ደረቁን ማካሮኒ ጨምሩ።',
        durationMinutes: 5,
      },
      {
        instruction: 'Cook until tender, about 10-12 minutes, then drain well.',
        instructionAm: 'ለ10-12 ደቂቃ የሚበስል ድረስ አብስለው ውሃውን በደንብ አጥፉ።',
        durationMinutes: 12,
      },
      {
        instruction:
          'Weigh the cooked batch and record the actual weight. The 180 g target is an unverified estimate.',
        instructionAm:
          'የበሰለውን ማካሮኒ ክብደት ይለኩ። 180 ግ መጠን ያልተረጋገጠ ግምት ነው።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'cooked_minced_beef',
    name: 'Cooked minced beef',
    nameAm: 'የበሰለ የተፈጨ ሥጋ',
    category: 'Prepared Foods',
    description:
      'Cooked lean minced beef with onion and oil. One estimated 85 g cooked serving from 100 g raw lean beef; final weight is not measured.',
    descriptionAm:
      'በሽንኩርትና በዘይት የበሰለ ቀጭን የተፈጨ የበሬ ሥጋ። ከ100 ግ ጥሬ ሥጋ 85 ግ የበሰለ ድርሻ ግምት፤ ክብደቱ ያልተለካ ነው።',
    foodType: 'prepared_food',
    mealType: 'any',
    isActive: false,
    servings: 1,
    finalWeightG: 85,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 5,
    cookTimeMin: 12,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (85 g cooked, estimated)',
        nameAm: '1 ድርሻ (85 ግ የበሰለ፣ ግምት)',
        type: 'edible',
        grams: 85,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Beef, lean, raw',
        quantity: 100,
        unit: 'g',
        gramsEquivalent: 100,
        weightBasis: 'edible',
        role: 'protein',
      },
      {
        refName: 'Onion, raw',
        quantity: 15,
        unit: 'g',
        gramsEquivalent: 15,
        weightBasis: 'edible',
        role: 'aromatic',
      },
      {
        refName: 'Vegetable oil',
        quantity: 5,
        unit: 'g',
        gramsEquivalent: 5,
        weightBasis: 'edible',
        role: 'fat',
      },
    ],
    steps: [
      {
        instruction: 'Peel and finely chop the onion.',
        instructionAm: 'ሽንኩርቱን ማጽዳትና በጥቃቅን መክተፍ።',
        durationMinutes: 3,
      },
      {
        instruction: 'Heat the oil in a pan over medium heat and soften the onion.',
        instructionAm: 'ዘይቱን በምግብ ማዘጋጃ ውስጥ አሞቅተው ሽንኩርቱን ለትንሽ ጊዜ ያብስሉ።',
        durationMinutes: 4,
      },
      {
        instruction:
          'Add the lean beef and cook, breaking it into small crumbles, until browned and cooked through.',
        instructionAm:
          'ቀጭኑን የበሬ ሥጋ ጨምሩና እየቀዱ እስኪበስልና ቀልቶ እስኪወጣ ድረስ ያብስሉ።',
        durationMinutes: 10,
      },
      {
        instruction:
          'Weigh the cooked beef and record the actual weight. The 85 g target is an unverified estimate.',
        instructionAm:
          'የበሰለውን ሥጋ ክብደት ይለኩ። 85 ግ መጠን ያልተረጋገጠ ግምት ነው።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'shiro_wot',
    name: 'Shiro wot',
    nameAm: 'ሽሮ ወጥ',
    category: 'Prepared Foods',
    description:
      'Ethiopian shiro stew base made from shiro powder, onion, oil, garlic, ginger and berbere. One estimated 200 g serving; final weight is not measured and shiro-powder nutrition is a labelled chickpea-flour proxy.',
    descriptionAm:
      'ከሽሮ ዱቄት፣ ሽንኩርት፣ ዘይት፣ ነጭ ሽንኩርት፣ ዝንጅብልና በርበሬ የተዘጋጀ የሽሮ ወጥ መሠረት። የ200 ግ ድርሻ እና የሽሮ ዱቄቱ መረጃ ያልተረጋገጡ ናቸው።',
    foodType: 'prepared_food',
    mealType: 'any',
    isActive: false,
    servings: 1,
    finalWeightG: 200,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 8,
    cookTimeMin: 25,
    difficulty: 'medium',
    portions: [
      {
        name: '1 serving (200 g cooked, estimated)',
        nameAm: '1 ድርሻ (200 ግ የበሰለ፣ ግምት)',
        type: 'edible',
        grams: 200,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Shiro powder',
        quantity: 35,
        unit: 'g',
        gramsEquivalent: 35,
        weightBasis: 'edible',
        role: 'base',
      },
      {
        refName: 'Onion, raw',
        quantity: 40,
        unit: 'g',
        gramsEquivalent: 40,
        weightBasis: 'edible',
        role: 'aromatic',
      },
      {
        refName: 'Vegetable oil',
        quantity: 10,
        unit: 'g',
        gramsEquivalent: 10,
        weightBasis: 'edible',
        role: 'fat',
      },
      {
        refName: 'Garlic, raw',
        quantity: 3,
        unit: 'g',
        gramsEquivalent: 3,
        weightBasis: 'edible',
        role: 'aromatic',
      },
      {
        refName: 'Ginger root, raw',
        quantity: 2,
        unit: 'g',
        gramsEquivalent: 2,
        weightBasis: 'edible',
        role: 'aromatic',
      },
      {
        refName: 'Berbere spice blend',
        quantity: 2,
        unit: 'g',
        gramsEquivalent: 2,
        weightBasis: 'edible',
        role: 'seasoning',
      },
    ],
    steps: [
      {
        instruction: 'Peel and finely chop the onion, garlic and ginger.',
        instructionAm: 'ሽንኩርት፣ ነጭ ሽንኩርት እና ዝንጅብል ማጽዳትና በጥቃቅን መክተፍ።',
        durationMinutes: 5,
      },
      {
        instruction: 'Heat the oil in a pot over medium heat and cook the onion until soft.',
        instructionAm: 'ዘይቱን በድስት ውስጥ አሞቅተው ሽንኩርቱን እስኪለሰልስ ያብስሉ።',
        durationMinutes: 5,
      },
      {
        instruction: 'Add the garlic, ginger and berbere; stir for 1 minute.',
        instructionAm: 'ነጭ ሽንኩርት፣ ዝንጅብል እና በርበሬ ጨምሩ፤ ለ1 ደቂቃ ያነቅቁ።',
        durationMinutes: 1,
      },
      {
        instruction:
          'Whisk the shiro powder with water until smooth, stir it into the pot and simmer gently, stirring, until thickened.',
        instructionAm:
          'የሽሮ ዱቄቱን ከውሃ ጋር አስተባብረው ወደ ድስቱ ጨምሩ፤ እየቀዱ እስኪወጥር ድረስ በቀስታ ያብስሉ።',
        durationMinutes: 15,
      },
      {
        instruction:
          'Weigh the cooked shiro wot. The 200 g serving target is an unverified estimate; shiro-powder values are also unverified chickpea-flour proxy data.',
        instructionAm:
          'የበሰለውን ሽሮ ወጥ ክብደት ይለኩ። 200 ግ መጠንና የሽሮ ዱቄቱ መረጃ ያልተረጋገጡ ናቸው።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'kinche',
    name: 'Kinche',
    nameAm: 'ቂንጬ',
    category: 'Prepared Foods',
    description:
      'Ethiopian cracked-wheat porridge base cooked with milk and butter. One estimated 250 g serving; final weight is not measured.',
    descriptionAm:
      'በወተትና በቅቤ የሚበስል የኢትዮጵያ የተፈጨ ስንዴ ቂንጬ መሠረት። የ250 ግ ድርሻ ግምት ሲሆን ክብደቱ አልተለካም።',
    foodType: 'prepared_food',
    mealType: 'any',
    isActive: false,
    servings: 1,
    finalWeightG: 250,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 3,
    cookTimeMin: 25,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (250 g cooked, estimated)',
        nameAm: '1 ድርሻ (250 ግ የበሰለ፣ ግምት)',
        type: 'edible',
        grams: 250,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Cracked wheat (bulgur), dry',
        quantity: 60,
        unit: 'g',
        gramsEquivalent: 60,
        weightBasis: 'edible',
        role: 'base',
      },
      {
        refName: 'Milk, whole',
        quantity: 150,
        unit: 'g',
        gramsEquivalent: 150,
        weightBasis: 'edible',
        role: 'liquid',
      },
      {
        refName: 'Butter, salted',
        quantity: 10,
        unit: 'g',
        gramsEquivalent: 10,
        weightBasis: 'edible',
        role: 'fat',
      },
    ],
    steps: [
      {
        instruction: 'Rinse the cracked wheat and drain well.',
        instructionAm: 'የተፈጨውን ስንዴ አጠቡና ውሃውን በደንብ አጥፉ።',
        durationMinutes: 2,
      },
      {
        instruction: 'Simmer the cracked wheat in water until tender, stirring often.',
        instructionAm: 'የተፈጨውን ስንዴ በውሃ ውስጥ እየቀዱ እስኪበስል ድረስ ያብስሉ።',
        durationMinutes: 15,
      },
      {
        instruction: 'Stir in the milk and butter and cook gently until creamy.',
        instructionAm: 'ወተቱንና ቅቤውን ጨምሩና ለስላሳ እስኪሆን ድረስ በቀስታ ያብስሉ።',
        durationMinutes: 10,
      },
      {
        instruction:
          'Weigh the kinche and record the actual weight. The 250 g serving target is an unverified estimate.',
        instructionAm:
          'የቂንጬውን ክብደት ይለኩ። 250 ግ መጠን ያልተረጋገጠ ግምት ነው።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'dish_macaroni_beef_cheese_avocado',
    name: 'Macaroni with Minced Beef, Cheese & Avocado',
    nameAm: 'ማካሮኒ በተፈጨ ሥጋ፣ አይብ እና አቮካዶ',
    category: 'Prepared Foods',
    description:
      'Cooked macaroni topped with cooked minced beef, ayib cheese and avocado. Serving weight is an unverified estimate; inactive pending taste approval.',
    descriptionAm:
      'የበሰለ ማካሮኒ ከተፈጨ የበሬ ሥጋ፣ ከአይብና ከአቮካዶ ጋር። የክብደት ግምቱ ያልተረጋገጠ ሲሆን ለቅምሻ ማረጋገጫ ያልተነሳ ነው።',
    foodType: 'dish',
    mealType: 'dinner',
    isActive: false,
    servings: 1,
    finalWeightG: 365,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 5,
    cookTimeMin: 0,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (365 g, estimated)',
        nameAm: '1 ድርሻ (365 ግ፣ ግምት)',
        type: 'edible',
        grams: 365,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Cooked macaroni',
        quantity: 180,
        unit: 'g',
        gramsEquivalent: 180,
        weightBasis: 'cooked',
        role: 'base',
      },
      {
        refName: 'Cooked minced beef',
        quantity: 85,
        unit: 'g',
        gramsEquivalent: 85,
        weightBasis: 'cooked',
        role: 'protein',
      },
      {
        refName: 'Ayib, fresh cottage cheese',
        quantity: 30,
        unit: 'g',
        gramsEquivalent: 30,
        weightBasis: 'edible',
        role: 'dairy',
      },
      {
        refName: 'Avocado, Hass, raw',
        quantity: 70,
        unit: 'g',
        gramsEquivalent: 70,
        weightBasis: 'edible',
        role: 'vegetable',
      },
    ],
    steps: [
      {
        instruction: 'Prepare the cooked macaroni and cooked minced beef bases according to their recipes.',
        instructionAm:
          'ማካሮኒውንና የተፈጨውን የበሬ ሥጋ በየራሳቸው የምግብ አዘገጃጀት መሠረት ያዘጋጁ።',
        durationMinutes: 0,
      },
      {
        instruction: 'Place 180 g cooked macaroni on a plate and top with 85 g cooked minced beef.',
        instructionAm:
          '180 ግ የበሰለ ማካሮኒ በሳህን ላይ አድርገው 85 ግ የበሰለ የተፈጨ ሥጋ ጨምሩ።',
        durationMinutes: 2,
      },
      {
        instruction: 'Crumble 30 g ayib over the hot macaroni and arrange 70 g avocado on the side.',
        instructionAm:
          '30 ግ አይብ በሙቀቱ ማካሮኒ ላይ ቀድደው 70 ግ አቮካዶ በጎን ያዘጋጁ።',
        durationMinutes: 2,
      },
      {
        instruction:
          'Serve immediately. Serving weight is an unverified estimate and the dish remains inactive until tasted.',
        instructionAm:
          'ወዲያውኑ ያቅርቡ። የአንድ ሰው ድርሻ ክብደት ያልተረጋገጠ ግምት ነው፤ ምግቡ እስኪቀመስ ድረስ አይነቃም።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'dish_shiro_injera_salad',
    name: 'Shiro Wot with Injera & Tomato Salad',
    nameAm: 'ሽሮ ወጥ ከእንጀራ እና ቲማቲም ሰላጣ ጋር',
    category: 'Prepared Foods',
    description:
      'Shiro wot served with injera and fresh tomato salad. Serving weight is an unverified estimate; shiro-powder values are a chickpea-flour proxy, injera values come from an FDC Survey formula using buckwheat flour and honey (not teff), and the dish is inactive pending taste approval.',
    descriptionAm:
      'ሽሮ ወጥ ከእንጀራና ከቲማቲም ሰላጣ ጋር። የክብደት ግምቱ፣ የሽሮ ዱቄት መረጃውና የእንጀራ መረጃው (ከጤፍ ሳይሆን ከሽማትና ከማር የተሰራ የFDC ቀመር) ያልተረጋገጡ ሲሆኑ ምግቡ ለቅምሻ ማረጋገጫ ያልተነሳ ነው።',
    foodType: 'dish',
    mealType: 'lunch',
    isActive: false,
    servings: 1,
    finalWeightG: 456,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 8,
    cookTimeMin: 0,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (456 g, estimated)',
        nameAm: '1 ድርሻ (456 ግ፣ ግምት)',
        type: 'edible',
        grams: 456,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Shiro wot',
        quantity: 200,
        unit: 'g',
        gramsEquivalent: 200,
        weightBasis: 'cooked',
        role: 'base',
      },
      {
        refName: 'Injera, Ethiopian bread',
        quantity: 150,
        unit: 'g',
        gramsEquivalent: 150,
        weightBasis: 'edible',
        role: 'staple',
      },
      {
        refName: 'Tomato, red, ripe, raw',
        quantity: 80,
        unit: 'g',
        gramsEquivalent: 80,
        weightBasis: 'edible',
        role: 'salad',
      },
      {
        refName: 'Onion, raw',
        quantity: 15,
        unit: 'g',
        gramsEquivalent: 15,
        weightBasis: 'edible',
        role: 'salad',
      },
      {
        refName: 'Vegetable oil',
        quantity: 5,
        unit: 'g',
        gramsEquivalent: 5,
        weightBasis: 'edible',
        role: 'salad',
      },
      {
        refName: 'Lemon, raw',
        quantity: 5,
        unit: 'g',
        gramsEquivalent: 5,
        weightBasis: 'edible',
        role: 'salad',
      },
      {
        refName: 'Salt, table',
        quantity: 1,
        unit: 'g',
        gramsEquivalent: 1,
        weightBasis: 'edible',
        role: 'seasoning',
      },
    ],
    steps: [
      {
        instruction: 'Prepare the shiro wot base and keep it warm.',
        instructionAm: 'የሽሮ ወጡን ያዘጋጁና ሙቀቱን ይጠብቁ።',
        durationMinutes: 0,
      },
      {
        instruction: 'Tear or cut 150 g injera and arrange it on a plate with 200 g shiro wot.',
        instructionAm: '150 ግ እንጀራ ቀድደው ከ200 ግ ሽሮ ወጥ ጋር በሳህን ላይ ያዘጋጁ።',
        durationMinutes: 3,
      },
      {
        instruction:
          'Mix 80 g tomato, 15 g onion, 5 g lemon juice, 5 g oil and 1 g salt to make the tomato salad.',
        instructionAm:
          '80 ግ ቲማቲም፣ 15 ግ ሽንኩርት፣ 5 ግ ሎሚ፣ 5 ግ ዘይት እና 1 ግ ጨው አደባልቀው የቲማቲም ሰላጣ ያዘጋጁ።',
        durationMinutes: 4,
      },
      {
        instruction:
          'Serve the salad beside the shiro and injera. Serving weight is an unverified estimate and the dish remains inactive until tasted.',
        instructionAm:
          'ሰላጣውን ከሽሮውና ከእንጀራው ጎን ያቅርቡ። የአንድ ሰው ድርሻ ክብደት ያልተረጋገጠ ግምት ነው፤ ምግቡ እስኪቀመስ ድረስ አይነቃም።',
        durationMinutes: null,
      },
    ],
  },
  {
    key: 'dish_kinche_egg_banana',
    name: 'Kinche with Boiled Egg & Banana',
    nameAm: 'ቂንጬ ከተቀቀለ እንቁላል እና ሙዝ ጋር',
    category: 'Prepared Foods',
    description:
      'Kinche served with a boiled egg and banana. Serving weight is an unverified estimate; inactive pending taste approval.',
    descriptionAm:
      'ቂንጬ ከተቀቀለ እንቁላልና ከሙዝ ጋር። የክብደት ግምቱ ያልተረጋገጠ ሲሆን ምግቡ ለቅምሻ ማረጋገጫ ያልተነሳ ነው።',
    foodType: 'dish',
    mealType: 'breakfast',
    isActive: false,
    servings: 1,
    finalWeightG: 418,
    finalWeightSource: FINAL_WEIGHT_SOURCE,
    prepTimeMin: 3,
    cookTimeMin: 0,
    difficulty: 'easy',
    portions: [
      {
        name: '1 serving (418 g, estimated)',
        nameAm: '1 ድርሻ (418 ግ፣ ግምት)',
        type: 'edible',
        grams: 418,
        isDefault: true,
      },
    ],
    lines: [
      {
        refName: 'Kinche',
        quantity: 250,
        unit: 'g',
        gramsEquivalent: 250,
        weightBasis: 'cooked',
        role: 'base',
      },
      {
        refName: 'Egg, whole, boiled',
        quantity: 50,
        unit: 'g',
        gramsEquivalent: 50,
        weightBasis: 'edible',
        role: 'protein',
      },
      {
        refName: 'Banana, raw',
        quantity: 118,
        unit: 'g',
        gramsEquivalent: 118,
        weightBasis: 'edible',
        role: 'fruit',
      },
    ],
    steps: [
      {
        instruction: 'Prepare the kinche base and keep it warm.',
        instructionAm: 'የቂንጬውን መሠረት ያዘጋጁና ሙቀቱን ይጠብቁ።',
        durationMinutes: 0,
      },
      {
        instruction: 'Place 250 g kinche in a bowl and add one peeled boiled egg (50 g).',
        instructionAm:
          '250 ግ ቂንጬ በሳህን ውስጥ አድርገው 1 የተቀቀለ እንቁላል (50 ግ) ጨምሩ።',
        durationMinutes: 2,
      },
      {
        instruction: 'Slice 118 g peeled banana and place it beside the kinche.',
        instructionAm: '118 ግ የተላጠ ሙዝ ቀርፎ ከቂንጬው ጎን ያዘጋጁ።',
        durationMinutes: 1,
      },
      {
        instruction:
          'Serve immediately. Serving weight is an unverified estimate and the dish remains inactive until tasted.',
        instructionAm:
          'ወዲያውኑ ያቅርቡ። የአንድ ሰው ድርሻ ክብደት ያልተረጋገጠ ግምት ነው፤ ምግቡ እስኪቀመስ ድረስ አይነቃም።',
        durationMinutes: null,
      },
    ],
  },
];
