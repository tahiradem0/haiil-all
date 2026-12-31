// Curated 20-food Ethiopian "twin" catalog used by the meal-plan algorithm.
//
// This is deliberately code-owned (not read from the `foods` table) so the
// algorithm keeps working even while the nutrition database is being cleaned.
// Existing DB rows are only resolved read-only to reuse their food_id / image.

import * as crypto from 'crypto';

export type CuratedKind =
  | 'base'
  | 'legume'
  | 'protein'
  | 'vegetable'
  | 'egg'
  | 'dairy'
  | 'fruit'
  | 'fat'
  | 'snack';

export type MealRole = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface CuratedServing {
  name: string;
  nameAm: string;
  grams: number;
}

export interface CuratedMacros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface CuratedFood {
  slug: string;
  name: string;
  nameAm: string;
  category: string;
  kind: CuratedKind;
  /** Base foods (Injera, Dabo, Kinche, Potato) must never be served alone. */
  isBase: boolean;
  mealRoles: MealRole[];
  /** Compatible twin foods (bidirectional check in canPair). */
  pairsWith: string[];
  serving: CuratedServing;
  /** Per 100 g edible portion. */
  macrosPer100g: CuratedMacros;
  vegan: boolean;
  glutenFree: boolean;
  /** Allergens: milk | egg | fish | gluten */
  allergens: string[];
  fastingOk: boolean;
  priceEtb: number;
  budgetTier: 'low' | 'medium' | 'high';
  vehicleType: 'none' | 'injera' | 'dabo';
  emoji: string;
  description: string;
  descriptionAm: string;
  /** Exact names of rows that may exist in the existing `foods` table. */
  dbAliases: string[];
}

const LUNCH_DINNER_ACCOMPANIMENTS = [
  'misir', 'shiro', 'kik', 'fasolia', 'gomen', 'tikil-gomen',
  'beetroot-salad', 'tomato-salad', 'doro-wot', 'beef-tibs', 'fish',
];

export const CURATED_FOODS: CuratedFood[] = [
  {
    slug: 'injera',
    name: 'Teff Injera',
    nameAm: 'የጤፍ እንጀራ',
    category: 'Staples',
    kind: 'base',
    isBase: true,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: LUNCH_DINNER_ACCOMPANIMENTS,
    serving: { name: '1 whole Teff Injera (160g)', nameAm: '1 ሙሉ የጤፍ እንጀራ (160 ግ)', grams: 160 },
    macrosPer100g: { calories: 145, protein: 5.5, carbs: 29, fat: 0.9, fiber: 2.0 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 35,
    budgetTier: 'low',
    vehicleType: 'injera',
    emoji: '🫓',
    description: 'Fermented teff flatbread, the traditional platter for stews and greens.',
    descriptionAm: 'ከወጥና ከአትክልት ጋር የሚበላ የጤፍ እንጀራ።',
    dbAliases: ['Teff Injera', 'Injera'],
  },
  {
    slug: 'kinche',
    name: 'Kinche (Cracked Barley Porridge)',
    nameAm: 'ቂንጬ (የገብስ ጥራጥሬ)',
    category: 'Staples',
    kind: 'base',
    isBase: true,
    mealRoles: ['breakfast'],
    pairsWith: ['egg', 'ayib', 'banana', 'avocado'],
    serving: { name: '1 warm bowl (250g)', nameAm: '1 ሳህን (250 ግ)', grams: 250 },
    macrosPer100g: { calories: 125, protein: 4.2, carbs: 24, fat: 1.6, fiber: 3.5 },
    vegan: true,
    glutenFree: false,
    allergens: ['gluten'],
    fastingOk: true,
    priceEtb: 70,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥣',
    description: 'Warm cracked-barley breakfast porridge.',
    descriptionAm: 'በቁርስ የሚበላ ሞቅ ያለ የገብስ ጥራጥሬ።',
    dbAliases: ['Cracked Wheat Porridge (Kinche)', 'Kinche'],
  },
  {
    slug: 'dabo',
    name: 'Whole Grain Ethiopian Bread (Brown Dabo)',
    nameAm: 'የእህል ዳቦ',
    category: 'Staples',
    kind: 'base',
    isBase: true,
    mealRoles: ['breakfast', 'lunch', 'dinner', 'snack'],
    pairsWith: ['egg', 'ayib', 'banana', 'avocado', ...LUNCH_DINNER_ACCOMPANIMENTS],
    serving: { name: '2 medium slices (90g)', nameAm: '2 ቁርጥራጭ ዳቦ (90 ግ)', grams: 90 },
    macrosPer100g: { calories: 245, protein: 9.5, carbs: 45, fat: 2.4, fiber: 4.5 },
    vegan: true,
    glutenFree: false,
    allergens: ['gluten'],
    fastingOk: true,
    priceEtb: 20,
    budgetTier: 'low',
    vehicleType: 'dabo',
    emoji: '🍞',
    description: 'Whole-grain Ethiopian bread, served with eggs, stews or tea.',
    descriptionAm: 'ከእንቁላል፣ ከወጥ ወይም ከሻይ ጋር የሚበላ የእህል ዳቦ።',
    dbAliases: ['Whole Grain Ethiopian Bread (Brown Dabo)', 'Dabo', 'Whole Wheat Dabo'],
  },
  {
    slug: 'potato',
    name: 'Boiled Potato',
    nameAm: 'የተቀቀለ ድንች',
    category: 'Staples',
    kind: 'base',
    isBase: true,
    mealRoles: ['breakfast', 'lunch', 'dinner'],
    pairsWith: ['egg', 'ayib', 'gomen', 'tikil-gomen', 'fasolia', 'shiro', 'kik', 'misir', 'doro-wot', 'beef-tibs', 'fish', 'tomato-salad', 'beetroot-salad'],
    serving: { name: '1 medium boiled potato (150g)', nameAm: '1 መካከለኛ ድንች (150 ግ)', grams: 150 },
    macrosPer100g: { calories: 87, protein: 2.0, carbs: 20, fat: 0.1, fiber: 1.8 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 30,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥔',
    description: 'Simple boiled potato served alongside stews or greens.',
    descriptionAm: 'ከወጥ ወይም ከአትክልት ጋር የሚበላ የተቀቀለ ድንች።',
    dbAliases: ['Boiled Potato'],
  },
  {
    slug: 'misir',
    name: 'Misir Wot (Red Lentil Stew)',
    nameAm: 'ምስር ወጥ',
    category: 'Legumes',
    kind: 'legume',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (240g)', nameAm: '1 ሳህን (240 ግ)', grams: 240 },
    macrosPer100g: { calories: 116, protein: 7.6, carbs: 16.5, fat: 2.5, fiber: 4.5 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 75,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🍲',
    description: 'Spiced red-lentil stew, a staple Ethiopian protein.',
    descriptionAm: 'በበርበሬ የሚዘጋጅ የምስር ወጥ።',
    dbAliases: ['Red Lentil Stew (Misir Wot)', 'Misir Wot'],
  },
  {
    slug: 'shiro',
    name: 'Shiro Wot (Chickpea Stew)',
    nameAm: 'ሽሮ ወጥ',
    category: 'Legumes',
    kind: 'legume',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (240g)', nameAm: '1 ሳህን (240 ግ)', grams: 240 },
    macrosPer100g: { calories: 120, protein: 7.0, carbs: 15, fat: 3.5, fiber: 5.0 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 85,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🍲',
    description: 'Ground chickpea and broad-bean stew simmered with berbere.',
    descriptionAm: 'ከሽምብራና ከባቄላ የሚዘጋጅ የሽሮ ወጥ።',
    dbAliases: ['Chickpea Stew (Shiro Wot)', 'Shiro Wot'],
  },
  {
    slug: 'kik',
    name: 'Kik Wot (Yellow Split Pea Stew)',
    nameAm: 'ክክ ወጥ',
    category: 'Legumes',
    kind: 'legume',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (240g)', nameAm: '1 ሳህን (240 ግ)', grams: 240 },
    macrosPer100g: { calories: 115, protein: 8.0, carbs: 18, fat: 1.8, fiber: 4.0 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 75,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🍲',
    description: 'Mild yellow split-pea stew.',
    descriptionAm: 'ቀላል የክክ ወጥ።',
    dbAliases: ['Mild Yellow Split Pea Stew (Kik Alicha)', 'Kik Wot'],
  },
  {
    slug: 'fasolia',
    name: 'Fasolia (Green Bean & Carrot Stew)',
    nameAm: 'ፎሶሊያ',
    category: 'Legumes',
    kind: 'legume',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (180g)', nameAm: '1 ሳህን (180 ግ)', grams: 180 },
    macrosPer100g: { calories: 78, protein: 2.4, carbs: 11, fat: 2.8, fiber: 3.0 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 70,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🍲',
    description: 'Green beans and carrots stewed with tomato and onion.',
    descriptionAm: 'ከሽንብራና ከካሮት የሚዘጋጅ ፎሶሊያ።',
    dbAliases: ['Green Bean & Carrot Stir-Fry (Fosolia)', 'Fasolia'],
  },
  {
    slug: 'gomen',
    name: 'Gomen (Collard Greens)',
    nameAm: 'ጎመን',
    category: 'Vegetables',
    kind: 'vegetable',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (160g)', nameAm: '1 ሳህን (160 ግ)', grams: 160 },
    macrosPer100g: { calories: 60, protein: 3.0, carbs: 5.5, fat: 2.8, fiber: 3.5 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 60,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥬',
    description: 'Collard greens sautéed with onion, garlic and spices.',
    descriptionAm: 'በሽንኩርትና በነጭ ሽንኩርት የሚዘጋጅ ጎመን።',
    dbAliases: ['Sautéed Collard Greens (Gomen Wot)', 'Gomen'],
  },
  {
    slug: 'tikil-gomen',
    name: 'Tikil Gomen (Cabbage & Carrot)',
    nameAm: 'ጥቅል ጎመን',
    category: 'Vegetables',
    kind: 'vegetable',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (180g)', nameAm: '1 ሳህን (180 ግ)', grams: 180 },
    macrosPer100g: { calories: 64, protein: 1.8, carbs: 9.5, fat: 2.2, fiber: 2.8 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 70,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥬',
    description: 'Cabbage, carrot and potato stewed with mild spices.',
    descriptionAm: 'ከጥቅል ጎመንና ከካሮት የሚዘጋጅ ለስላሳ ወጥ።',
    dbAliases: ['Spiced Cabbage & Carrot Stew (Tikil Gomen)', 'Tikil Gomen'],
  },
  {
    slug: 'beetroot-salad',
    name: 'Beetroot Salad',
    nameAm: 'የበትር ሰላጣ',
    category: 'Vegetables',
    kind: 'vegetable',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (150g)', nameAm: '1 ሳህን (150 ግ)', grams: 150 },
    macrosPer100g: { calories: 75, protein: 1.8, carbs: 14, fat: 1.5, fiber: 2.5 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 60,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥗',
    description: 'Beetroot and potato salad with lemon and onion.',
    descriptionAm: 'ከበትርና ከድንች የሚዘጋጅ ሰላጣ።',
    dbAliases: ['Key Sir Salad (Spiced Ethiopian Beetroot & Potato)', 'Beetroot Salad'],
  },
  {
    slug: 'tomato-salad',
    name: 'Tomato & Onion Salad',
    nameAm: 'የቲማቲም ሰላጣ',
    category: 'Vegetables',
    kind: 'vegetable',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (150g)', nameAm: '1 ሳህን (150 ግ)', grams: 150 },
    macrosPer100g: { calories: 42, protein: 1.2, carbs: 6.5, fat: 1.4, fiber: 1.4 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 55,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥗',
    description: 'Fresh tomato, onion and chili salad.',
    descriptionAm: 'ትኩስ ቲማቲም፣ ሽንኩርትና ቃሪያ ሰላጣ።',
    dbAliases: ['Timatim Kurt (Fresh Tomato & Chili Salad)', 'Tomato & Onion Salad'],
  },
  {
    slug: 'doro-wot',
    name: 'Doro Wot (Chicken Stew)',
    nameAm: 'ዶሮ ወጥ',
    category: 'Protein',
    kind: 'protein',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 bowl (240g)', nameAm: '1 ሳህን (240 ግ)', grams: 240 },
    macrosPer100g: { calories: 190, protein: 19, carbs: 5, fat: 10, fiber: 0.8 },
    vegan: false,
    glutenFree: true,
    allergens: ['milk'],
    fastingOk: false,
    priceEtb: 200,
    budgetTier: 'high',
    vehicleType: 'none',
    emoji: '🍗',
    description: 'Slow-simmered chicken stew with berbere and spiced butter.',
    descriptionAm: 'በበርበሬና በቅቤ የሚዘጋጅ የዶሮ ወጥ።',
    dbAliases: ['Traditional Chicken Stew (Doro Wot)', 'Doro Wot'],
  },
  {
    slug: 'beef-tibs',
    name: 'Beef Tibs (Lean)',
    nameAm: 'የበሬ ጥብስ',
    category: 'Protein',
    kind: 'protein',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 plate (200g)', nameAm: '1 ሳህን (200 ግ)', grams: 200 },
    macrosPer100g: { calories: 205, protein: 27, carbs: 2, fat: 10, fiber: 0.4 },
    vegan: false,
    glutenFree: true,
    allergens: [],
    fastingOk: false,
    priceEtb: 190,
    budgetTier: 'high',
    vehicleType: 'none',
    emoji: '🥩',
    description: 'Lean beef sautéed with onion, rosemary and chili.',
    descriptionAm: 'በሽንኩርትና በቅመማ ቅመም የሚጠበስ የበሬ ስጋ።',
    dbAliases: ['Beef Tibs (Siga Tibs)', 'Beef Tibs'],
  },
  {
    slug: 'fish',
    name: 'Grilled Nile Perch Fillet',
    nameAm: 'የተጠበሰ አሳ',
    category: 'Protein',
    kind: 'protein',
    isBase: false,
    mealRoles: ['lunch', 'dinner'],
    pairsWith: ['injera', 'dabo', 'potato'],
    serving: { name: '1 fillet (180g)', nameAm: '1 የአሳ ቁርጥራጭ (180 ግ)', grams: 180 },
    macrosPer100g: { calories: 115, protein: 22, carbs: 0, fat: 2.5, fiber: 0 },
    vegan: false,
    glutenFree: true,
    allergens: ['fish'],
    fastingOk: false,
    priceEtb: 160,
    budgetTier: 'medium',
    vehicleType: 'none',
    emoji: '🐟',
    description: 'Fresh Nile perch fillet grilled with lemon and herbs.',
    descriptionAm: 'በሎሚና በቅመም የተጠበሰ የአሳ ስጋ።',
    dbAliases: ['Grilled Nile Perch Fillet', 'Grilled Fish'],
  },
  {
    slug: 'egg',
    name: 'Boiled Egg',
    nameAm: 'የተቀቀለ እንቁላል',
    category: 'Protein',
    kind: 'egg',
    isBase: false,
    mealRoles: ['breakfast', 'lunch', 'dinner'],
    pairsWith: ['kinche', 'dabo', 'potato', 'injera', 'tomato-salad'],
    serving: { name: '2 boiled eggs (100g)', nameAm: '2 የተቀቀሉ እንቁላሎች (100 ግ)', grams: 100 },
    macrosPer100g: { calories: 143, protein: 12.6, carbs: 0.8, fat: 9.5, fiber: 0 },
    vegan: false,
    glutenFree: true,
    allergens: ['egg'],
    fastingOk: false,
    priceEtb: 45,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥚',
    description: 'Simple boiled eggs, rich in complete protein.',
    descriptionAm: 'በቀላሉ የሚበላ የተቀቀለ እንቁላል።',
    dbAliases: ['Boiled Eggs (Enkulal Qiqil)', 'Boiled Egg', 'Whole Egg (Enkulal)'],
  },
  {
    slug: 'ayib',
    name: 'Ayib (Ethiopian Cottage Cheese)',
    nameAm: 'አይብ',
    category: 'Dairy',
    kind: 'dairy',
    isBase: false,
    mealRoles: ['breakfast', 'snack', 'lunch', 'dinner'],
    pairsWith: ['kinche', 'dabo', 'potato', 'banana', 'avocado', 'beetroot-salad'],
    serving: { name: '1/2 cup (100g)', nameAm: '1/2 ኩባያ (100 ግ)', grams: 100 },
    macrosPer100g: { calories: 98, protein: 11.1, carbs: 3.4, fat: 4.3, fiber: 0 },
    vegan: false,
    glutenFree: true,
    allergens: ['milk'],
    fastingOk: false,
    priceEtb: 55,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🧀',
    description: 'Fresh mild Ethiopian cottage cheese.',
    descriptionAm: 'ትኩስና ለስላሳ የኢትዮጵያ አይብ።',
    dbAliases: ['Fresh Ethiopian Cottage Cheese (Ayib)', 'Ayib'],
  },
  {
    slug: 'banana',
    name: 'Banana',
    nameAm: 'ሙዝ',
    category: 'Fruit',
    kind: 'fruit',
    isBase: false,
    mealRoles: ['breakfast', 'snack'],
    pairsWith: ['kinche', 'dabo', 'potato', 'ayib', 'avocado', 'kolo'],
    serving: { name: '1 medium banana (120g)', nameAm: '1 መካከለኛ ሙዝ (120 ግ)', grams: 120 },
    macrosPer100g: { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 20,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🍌',
    description: 'Fresh banana, quick energy and potassium.',
    descriptionAm: 'ትኩስ ሙዝ።',
    dbAliases: ['Fresh Banana', 'Banana'],
  },
  {
    slug: 'avocado',
    name: 'Avocado',
    nameAm: 'አቮካዶ',
    category: 'Healthy Fat',
    kind: 'fat',
    isBase: false,
    mealRoles: ['breakfast', 'snack'],
    pairsWith: ['kinche', 'dabo', 'potato', 'banana', 'ayib', 'kolo'],
    serving: { name: '1/2 avocado (100g)', nameAm: '1/2 አቮካዶ (100 ግ)', grams: 100 },
    macrosPer100g: { calories: 160, protein: 2.0, carbs: 8.5, fat: 14.7, fiber: 6.7 },
    vegan: true,
    glutenFree: true,
    allergens: [],
    fastingOk: true,
    priceEtb: 40,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥑',
    description: 'Creamy avocado with heart-healthy fats and fibre.',
    descriptionAm: 'በጤናማ ስብና በፋይበር የበለጸገ አቮካዶ።',
    dbAliases: ['Fresh Avocado', 'Avocado'],
  },
  {
    slug: 'kolo',
    name: 'Kolo (Roasted Barley & Chickpea)',
    nameAm: 'ኮሎ',
    category: 'Snack',
    kind: 'snack',
    isBase: false,
    mealRoles: ['snack', 'breakfast'],
    pairsWith: ['banana', 'avocado', 'ayib', 'dabo'],
    serving: { name: '1 handful (40g)', nameAm: '1 እፍኝ (40 ግ)', grams: 40 },
    macrosPer100g: { calories: 385, protein: 13.5, carbs: 68, fat: 5.2, fiber: 8.0 },
    vegan: true,
    glutenFree: false,
    allergens: ['gluten'],
    fastingOk: true,
    priceEtb: 25,
    budgetTier: 'low',
    vehicleType: 'none',
    emoji: '🥜',
    description: 'Roasted barley and chickpea snack.',
    descriptionAm: 'የተጠበሰ የገብስና የሽምብራ ኮሎ።',
    dbAliases: ['Ethiopian Roasted Kolo (Barley & Chickpea)', 'Kolo'],
  },
];

export const CURATED_BY_SLUG: Record<string, CuratedFood> = Object.fromEntries(
  CURATED_FOODS.map((food) => [food.slug, food]),
);

export interface ResolvedCuratedFood extends CuratedFood {
  /** Existing DB row id when matched, otherwise a deterministic UUID. */
  dbFoodId: string;
  dbRow: any | null;
  imageUrl: string | null;
  matchedInDb: boolean;
}

/** Deterministic UUID for curated foods that have no row in the database yet. */
export function curatedUuid(slug: string): string {
  const hash = crypto.createHash('sha1').update(`haiil-curated-food:${slug}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

const normalizeName = (value: any): string =>
  String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Resolves the curated catalog against active DB foods (read-only) so plan items
 * can reuse existing food ids/images without relying on DB macro values.
 */
export function resolveCuratedCatalog(allFoods: any[]): ResolvedCuratedFood[] {
  const byName = new Map<string, any>();
  for (const row of allFoods || []) {
    const key = normalizeName(row?.name);
    if (key && !byName.has(key)) byName.set(key, row);
  }

  return CURATED_FOODS.map((food) => {
    let dbRow: any = null;
    for (const alias of [food.name, ...food.dbAliases]) {
      const match = byName.get(normalizeName(alias));
      if (match) {
        dbRow = match;
        break;
      }
    }
    return {
      ...food,
      dbFoodId: dbRow?.food_id ? String(dbRow.food_id) : curatedUuid(food.slug),
      dbRow,
      imageUrl: dbRow?.image_url || null,
      matchedInDb: Boolean(dbRow),
    };
  });
}

/** Twin compatibility is symmetric. */
export function canPair(a: ResolvedCuratedFood, b: ResolvedCuratedFood): boolean {
  if (a.slug === b.slug) return false;
  return a.pairsWith.includes(b.slug) || b.pairsWith.includes(a.slug);
}

export function servingMacros(food: CuratedFood) {
  const factor = food.serving.grams / 100;
  return {
    calories: food.macrosPer100g.calories * factor,
    protein: food.macrosPer100g.protein * factor,
    carbs: food.macrosPer100g.carbs * factor,
    fat: food.macrosPer100g.fat * factor,
    fiber: food.macrosPer100g.fiber * factor,
  };
}

export function foodAllergens(food: CuratedFood): string[] {
  const list = new Set<string>((food.allergens || []).map((a) => a.toLowerCase()));
  if (!food.glutenFree) list.add('gluten');
  if (food.kind === 'egg') list.add('egg');
  return Array.from(list);
}
