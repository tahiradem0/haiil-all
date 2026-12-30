import { buildIngredients, type IngredientSpec } from './seed-types';

const G: IngredientSpec[] = [
  {
    key: 'teff_raw', name: 'Teff grain, raw', nameAm: 'ጤፍ (ጥሬ እህል)', category: 'Grains & Starches',
    n: [367, 13.3, 73.4, 2.4, 8, 1.8, 0.5, 0, 0, 12, 427, 180, 7.6, 184, 3.6, 290, 0, 0, 0, 0, null],
    price: 160, yieldPct: 100, colors: ['color_brown'], source: 'efct',
    desc: 'Raw ivory/brown teff grain; grind for injera or cook as whole-grain porridge.',
    descAm: 'ጥሬ የጤፍ እህል፤ ለእንጀራ ይፈጩ ወይም እንደ ገንፎ ያብስሉ።',
  },
  {
    key: 'oats_raw', name: 'Oats, rolled, raw', nameAm: 'አጃ (ሮልድ ኦትስ)', category: 'Grains & Starches',
    n: [389, 16.89, 66.27, 6.9, 10.6, 0, 1.217, 0, 0, 2, 429, 54, 4.72, 177, 3.97, 523, 0, 0, 0, 0, 56],
    price: 170, yieldPct: 100, colors: ['color_beige'], tags: ['vegan', 'fasting_friendly'],
    desc: 'Rolled oats; may contain traces of gluten from processing, so no gluten-free claim.',
    descAm: 'የተጠበበ አጃ፤ በአቀናባበር ምክንያት የግሉተን ፍለጋ ሊኖር ስለሚችል ነጻ አይደለም።',
  },
  {
    key: 'barley_raw', name: 'Barley, hulled, raw', nameAm: 'ገብስ (ጥሬ)', category: 'Grains & Starches',
    n: [354, 12.48, 73.48, 2.3, 17.3, 0.8, 0.482, 0, 0, 12, 452, 33, 3.6, 133, 2.77, 264, 0, 0, 0, 0, 19],
    price: 75, yieldPct: 100, colors: ['color_beige'], tags: ['vegan', 'fasting_friendly'], allergens: ['gluten'],
  },
  {
    key: 'whole_wheat_raw', name: 'Wheat, whole grain, raw', nameAm: 'ሙሉ ስንዴ', category: 'Grains & Starches',
    n: [340, 13.21, 71.97, 2.5, 10.7, 0.41, 0.43, 0, 0, 2, 363, 34, 3.6, 137, 2.6, 357, 0, 0, 0, 0, 44],
    price: 65, yieldPct: 100, colors: ['color_brown'], tags: ['vegan', 'fasting_friendly'], allergens: ['gluten'],
  },
  {
    key: 'maize_raw', name: 'Maize (corn), whole grain, raw', nameAm: 'በቆሎ (የበሰለ እህል)', category: 'Grains & Starches',
    n: [365, 9.42, 74.26, 4.74, 7.3, 0.64, 0.667, 0, 0, 35, 287, 7, 2.71, 127, 2.21, 210, 11, 0, 0, 0, 19],
    price: 55, yieldPct: 100, colors: ['color_yellow'],
  },
  {
    key: 'sorghum_raw', name: 'Sorghum grain, raw', nameAm: 'ማሽላ (ጥሬ እህል)', category: 'Grains & Starches',
    n: [329, 10.62, 72.09, 3.46, 6.7, 2.53, 0.6, 0, 0, 6, 363, 13, 3.36, 165, 1.67, 289, 0, 0, 0, 0, 20],
    price: 60, yieldPct: 100, colors: ['color_beige'],
  },
  {
    key: 'millet_raw', name: 'Millet grain, raw', nameAm: 'ዳጉሳ (ጥሬ እህል)', category: 'Grains & Starches',
    n: [378, 11.02, 72.85, 4.22, 8.5, 0, 0.723, 0, 0, 5, 195, 8, 3.01, 114, 1.68, 285, 0, 0, 0, 0, 85],
    price: 90, yieldPct: 100, colors: ['color_yellow'],
  },
  {
    key: 'brown_rice_raw', name: 'Brown rice, long-grain, raw', nameAm: 'ቡናማ ሩዝ (ጥሬ)', category: 'Grains & Starches',
    n: [370, 7.54, 76.25, 2.92, 3.6, 0.66, 0.584, 0, 0, 5, 223, 9, 1.47, 116, 2.02, 264, 0, 0, 0, 0, 9],
    price: 220, yieldPct: 100, colors: ['color_brown'],
  },
];

const R: IngredientSpec[] = [
  {
    key: 'potato_raw', name: 'Potato, flesh and skin, raw', nameAm: 'ድንች', category: 'Starchy Roots',
    n: [77, 2.05, 17.49, 0.09, 2.2, 0.82, 0.025, 0, 0, 6, 425, 12, 0.81, 23, 0.3, 57, 0, 19.7, 0, 0, 15],
    price: 40, yieldPct: 85, colors: ['color_brown'],
  },
  {
    key: 'sweet_potato_raw', name: 'Sweet potato, raw', nameAm: 'ስኳር ድንች', category: 'Starchy Roots',
    n: [86, 1.57, 20.12, 0.05, 3, 4.18, 0.018, 0, 0, 55, 337, 30, 0.61, 25, 0.3, 47, 709, 2.4, 0, 0, 11],
    price: 45, yieldPct: 80, colors: ['color_orange'],
  },
  {
    key: 'taro_raw', name: 'Taro root, raw', nameAm: 'ጎድፈረስ (ታሮ)', category: 'Starchy Roots',
    n: [112, 1.5, 26.46, 0.2, 4.1, 0.4, 0.041, 0, 0, 11, 591, 43, 0.55, 33, 0.23, 84, 4, 4.5, 0, 0, 22],
    price: 55, yieldPct: 80, colors: ['color_beige'],
  },
  {
    key: 'anchote_raw', name: 'Anchote root, raw', nameAm: 'አንጮቴ', category: 'Starchy Roots',
    n: [105, 1.8, 24, 0.3, 3.5, null, 0.1, 0, 0, 20, 320, 60, 1.5, 25, 0.3, 50, 5, 8, 0, 0, null],
    price: 60, yieldPct: 80, colors: ['color_brown'], source: 'efct',
    desc: 'Ethiopian anchote (Coccinia abyssinica) tuber; peel and cook thoroughly before eating.',
    descAm: 'የኢትዮጵያ አንጮቴ ስር፤ አጥፍተው በደንብ አብስለው ይመገቡ።',
  },
];

const L: IngredientSpec[] = [
  {
    key: 'lentils_raw', name: 'Lentils, dry, raw', nameAm: 'ምስር (ደረቅ)', category: 'Legumes',
    n: [352, 24.63, 63.35, 1.06, 10.7, 2.03, 0.154, 0, 0, 6, 955, 19, 6.51, 47, 3.27, 451, 2, 4.5, 0, 0, 479],
    price: 130, yieldPct: 100, colors: ['color_orange'],
  },
  {
    key: 'chickpeas_raw', name: 'Chickpeas, dry, raw', nameAm: 'ሽምብራ (ደረቅ)', category: 'Legumes',
    n: [378, 20.47, 62.95, 6.04, 12.2, 10.7, 0.603, 0, 0, 24, 875, 105, 6.24, 79, 2.76, 366, 3, 4, 0, 0, 557],
    price: 145, yieldPct: 100, colors: ['color_beige'],
  },
  {
    key: 'fava_beans_raw', name: 'Fava beans, dry, raw', nameAm: 'ባቄላ (ደረቅ)', category: 'Legumes',
    n: [341, 26.12, 58.29, 1.53, 25, 5.7, 0.254, 0, 0, 13, 1062, 103, 6.7, 192, 3.14, 421, 3, 1.4, 0, 0, 423],
    price: 120, yieldPct: 100, colors: ['color_beige'],
  },
  {
    key: 'split_peas_raw', name: 'Split peas, dry, raw', nameAm: 'የተከፈለ አተር (ደረቅ)', category: 'Legumes',
    n: [352, 24.55, 60.37, 2.7, 22.5, 8, 0.393, 0, 0, 15, 981, 37, 4.82, 115, 3.34, 312, 5, 0.6, 0, 0, 274],
    price: 135, yieldPct: 100, colors: ['color_yellow'],
  },
  {
    key: 'kidney_beans_raw', name: 'Kidney beans, dry, raw', nameAm: 'ቀይ ቦሎቄ (ደረቅ)', category: 'Legumes',
    n: [333, 23.58, 59.8, 0.83, 24.9, 2.23, 0.12, 0, 0, 24, 1406, 143, 8.2, 140, 2.79, 407, 0, 4.5, 0, 0, 394],
    price: 160, yieldPct: 100, colors: ['color_red'],
  },
  {
    key: 'white_beans_raw', name: 'White beans, dry, raw', nameAm: 'ነጭ ቦሎቄ (ደረቅ)', category: 'Legumes',
    n: [337, 22.33, 60.75, 1.5, 15.2, 2.11, 0.389, 0, 0, 5, 1795, 240, 10.44, 190, 3.67, 301, 0, 0, 0, 0, 388],
    price: 160, yieldPct: 100, colors: ['color_white'],
  },
  {
    key: 'soybeans_raw', name: 'Soybeans, dry, raw', nameAm: 'አኩሪ አተር (ደረቅ)', category: 'Legumes',
    n: [446, 36.49, 30.16, 19.94, 9.3, 7.33, 2.884, 0, 0, 2, 1797, 277, 15.7, 280, 4.89, 704, 1, 6, 0, 0, 375],
    price: 150, yieldPct: 100, colors: ['color_beige'], allergens: ['soy'],
  },
];

const N: IngredientSpec[] = [
  {
    key: 'peanuts_raw', name: 'Peanuts, raw', nameAm: 'ኦቾሎኒ (ጥሬ)', category: 'Nuts & Seeds', addon: true,
    n: [567, 25.8, 16.13, 49.24, 8.5, 4.72, 6.893, 0, 0, 18, 705, 92, 4.58, 168, 3.27, 376, 0, 0, 0, 0, 240],
    price: 300, portion: ['1 handful peanuts (30 g)', '1 እፍኝ ኦቾሎኒ (30 ግ)', 30, 32],
    colors: ['color_brown'], allergens: ['peanuts'],
  },
  {
    key: 'almonds_raw', name: 'Almonds, raw', nameAm: 'አልሞንድ (ጥሬ)', category: 'Nuts & Seeds', addon: true,
    n: [579, 21.15, 21.55, 49.93, 12.5, 4.35, 3.802, 0, 0, 1, 733, 269, 3.71, 270, 3.12, 481, 0, 0, 0, 0, 44],
    price: 700, portion: ['1 handful almonds (28 g)', '1 እፍኝ አልሞንድ (28 ግ)', 28, 28],
    colors: ['color_brown'], allergens: ['tree_nuts'],
  },
  {
    key: 'flaxseed_raw', name: 'Flaxseed, raw', nameAm: 'ተልባ (የተቀጠቀጠ ዘር)', category: 'Nuts & Seeds', addon: true,
    n: [534, 18.29, 28.88, 42.16, 27.3, 1.55, 3.663, 0, 0, 30, 813, 255, 5.73, 392, 4.34, 642, 0, 0.6, 0, 0, 87],
    price: 380, portion: ['1 tablespoon ground flaxseed', '1 የሾርባ ማንኪያ የተፈጨ ተልባ', 10, 10],
    colors: ['color_brown'],
  },
  {
    key: 'sesame_raw', name: 'Sesame seeds, raw', nameAm: 'ሰሊጥ (ጥሬ)', category: 'Nuts & Seeds', addon: true,
    n: [573, 17.73, 23.45, 49.67, 11.8, 0.3, 6.957, 0, 0, 11, 468, 975, 14.55, 351, 7.75, 629, 0, 0, 0, 0, 97],
    price: 350, portion: ['1 tablespoon sesame seeds', '1 የሾርባ ማንኪያ ሰሊጥ', 9, 9],
    colors: ['color_beige'], allergens: ['sesame'],
  },
  {
    key: 'sunflower_seeds_raw', name: 'Sunflower seeds, hulled, raw', nameAm: 'የሰንፍሎወር ዘር', category: 'Nuts & Seeds', addon: true,
    n: [584, 20.78, 20, 51.46, 8.6, 2.62, 4.455, 0, 0, 9, 645, 78, 5.25, 325, 5, 660, 0, 1.4, 0, 0, 227],
    price: 320, portion: ['1 tablespoon sunflower seeds', '1 የሾርባ ማንኪያ የሰንፍሎወር ዘር', 9, 10],
    colors: ['color_beige'],
  },
  {
    key: 'niger_seeds_raw', name: 'Niger seeds (nug), raw', nameAm: 'ኑግ (ጥሬ ዘር)', category: 'Nuts & Seeds', addon: true,
    n: [520, 17.5, 28, 37, 10, null, 5, 0, 0, 10, 700, 200, 8, 350, 4, 600, 0, 0, 0, 0, null],
    price: 280, yieldPct: 100, portion: ['1 tablespoon niger seeds', '1 የሾርባ ማንኪያ ኑግ', 9, 9],
    colors: ['color_black'], source: 'efct',
  },
  {
    key: 'safflower_seeds_raw', name: 'Safflower seeds (suf), raw', nameAm: 'ሱፍ (ጥሬ ዘር)', category: 'Nuts & Seeds', addon: true,
    n: [517, 16.18, 34.29, 38.45, 8.6, null, 3.6, 0, 0, 10, 687, 78, 4.9, 353, 5, 644, 0, 0, 0, 0, 160],
    price: 300, portion: ['1 tablespoon safflower seeds', '1 የሾርባ ማንኪያ ሱፍ', 9, 10],
    colors: ['color_white'],
  },
  {
    key: 'pumpkin_seeds_raw', name: 'Pumpkin seeds, hulled, raw', nameAm: 'የዱባ ዘር (ጥሬ)', category: 'Nuts & Seeds', addon: true,
    n: [559, 30.23, 10.71, 49.05, 6, 1.4, 8.66, 0, 0, 7, 809, 46, 8.82, 592, 7.64, 1233, 1, 1.9, 0, 0, 58],
    price: 500, portion: ['1 tablespoon pumpkin seeds', '1 የሾርባ ማንኪያ የዱባ ዘር', 10, 11],
    colors: ['color_green'],
  },
];

export const grainRootLegumeNutIngredients = [
  ...buildIngredients(G),
  ...buildIngredients(R),
  ...buildIngredients(L),
  ...buildIngredients(N),
];
