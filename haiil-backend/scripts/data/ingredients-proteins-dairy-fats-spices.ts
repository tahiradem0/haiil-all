import { buildIngredients, type IngredientSpec } from './seed-types';

const P: IngredientSpec[] = [
  {
    key: 'egg_raw', name: 'Egg, whole, raw', nameAm: 'ጥሬ እንቁላል', category: 'Protein Foods',
    n: [143, 12.56, 0.72, 9.51, 0, 0.37, 3.126, 0, 372, 142, 154, 56, 1.75, 12, 1.29, 198, 160, 0, 82, 0.89, 47],
    price: 480, portion: ['1 large egg, shelled', '1 ትልቅ እንቁላል (የተጣለ)', 50, 56],
    colors: ['color_yellow'], allergens: ['egg'],
  },
  {
    key: 'chicken_breast_raw', name: 'Chicken breast, skinless, raw', nameAm: 'የዶሮ ጡት ሥጋ (ጥሬ)', category: 'Protein Foods',
    n: [120, 22.5, 0, 2.62, 0, 0, 0.563, 0, 73, 45, 256, 5, 0.37, 29, 0.68, 213, 6, 0, 9, 0.21, 9],
    price: 700, yieldPct: 95, colors: ['color_pink'],
  },
  {
    key: 'lean_beef_raw', name: 'Beef, lean, raw', nameAm: 'የበሬ ሥጋ (ቀጭን፣ ጥሬ)', category: 'Protein Foods',
    n: [137, 21.38, 0, 5.5, 0, 0, 2, 0.1, 59, 55, 330, 18, 2.6, 22, 4.8, 200, 0, 0, 0, 2.1, 9],
    price: 1200, yieldPct: 92, colors: ['color_red'],
  },
  {
    key: 'lean_goat_raw', name: 'Goat meat, lean, raw', nameAm: 'የፍየል ሥጋ (ቀጭን፣ ጥሬ)', category: 'Protein Foods',
    n: [109, 20.6, 0, 2.31, 0, 0, 0.71, 0, 57, 82, 385, 17, 3.5, 24, 3.9, 190, 0, 0, 0, 1.1, 5],
    price: 1100, yieldPct: 90, colors: ['color_red'],
  },
  {
    key: 'liver_raw', name: 'Beef liver, raw', nameAm: 'የበሬ ጉበት (ጥሬ)', category: 'Protein Foods',
    n: [135, 20.36, 3.89, 3.63, 0, 0, 1.405, 0, 275, 69, 313, 5, 4.9, 18, 4, 387, 4970, 1.3, 15, 59.3, 290],
    price: 500, yieldPct: 95, colors: ['color_red'],
  },
  {
    key: 'tilapia_raw', name: 'Tilapia, raw', nameAm: 'ጥሬ ቲላፒያ (ዓሣ)', category: 'Protein Foods',
    n: [96, 20.08, 0, 1.7, 0, 0, 0.585, 0, 50, 52, 302, 10, 1.7, 27, 0.32, 170, 0, 0, 150, 1.86, 24],
    price: 350, yieldPct: 85, colors: ['color_white'], allergens: ['fish'],
  },
  {
    key: 'nile_perch_raw', name: 'Nile perch, raw', nameAm: 'የናይል ፐርች (ዓሣ፣ ጥሬ)', category: 'Protein Foods',
    n: [110, 21, 0, 2.5, 0, 0, 0.8, 0, 50, 60, 330, 20, 1, 25, 0.5, 180, 10, 0, 120, 2, 10],
    price: 450, yieldPct: 85, colors: ['color_white'], allergens: ['fish'], source: 'efct',
  },
  {
    key: 'sardines_raw', name: 'Sardines, raw', nameAm: 'ሰርዲን (ዓሣ፣ ጥሬ)', category: 'Protein Foods',
    n: [131, 20.21, 0, 5, 0, 0, 1.5, 0, 110, 118, 420, 180, 2, 37, 2, 450, 40, 0, 170, 4.5, 10],
    price: 400, yieldPct: 90, colors: ['color_white'], allergens: ['fish'],
  },
  {
    key: 'tuna_raw', name: 'Tuna, fresh, raw', nameAm: 'ቱና (ዓሣ፣ ጥሬ)', category: 'Protein Foods',
    n: [144, 23.33, 0, 4.9, 0, 0, 1.257, 0, 50, 50, 252, 16, 1, 50, 0.6, 200, 10, 0, 60, 4.5, 10],
    price: 700, yieldPct: 90, colors: ['color_red'], allergens: ['fish'],
  },
];

const D: IngredientSpec[] = [
  {
    key: 'milk_whole', name: 'Milk, whole', nameAm: 'ሙሉ ወተት', category: 'Dairy',
    n: [61, 3.15, 4.8, 3.25, 0, 5.05, 1.865, 0, 10, 43, 132, 113, 0.03, 10, 0.37, 84, 46, 0, 0, 0.45, 5],
    price: 90, yieldPct: 100, portion: ['1 cup milk (240 ml)', '1 ኩባያ ወተት', 244, 250],
    colors: ['color_white'], allergens: ['milk'],
  },
  {
    key: 'yogurt_ergo', name: 'Yogurt, plain, whole milk (ergo)', nameAm: 'እርጎ', category: 'Dairy', addon: true,
    n: [61, 3.47, 4.66, 3.25, 0, 4.66, 2.096, 0, 13, 46, 155, 121, 0.05, 12, 0.59, 95, 27, 0, 0, 0.37, 11],
    price: 140, portion: ['1 cup plain yogurt', '1 ኩባያ እርጎ', 245, 250],
    colors: ['color_white'], allergens: ['milk'],
  },
  {
    key: 'ayib', name: 'Ayib, fresh cottage cheese', nameAm: 'አይብ', category: 'Dairy', addon: true,
    n: [123, 10.8, 3.2, 7.5, 0, 3.2, 4.8, 0, 25, 340, 100, 320, 0.5, 12, 0.6, 200, 15, 0, 0, 0.5, 10],
    price: 300, portion: ['1/2 cup crumbled ayib', '½ ኩባያ የተፈጨ አይብ', 60, 65],
    colors: ['color_white'], allergens: ['milk'], source: 'efct',
    desc: 'Fresh Ethiopian ayib cheese; crumble over the warm dish.',
    descAm: 'ትኩስ የኢትዮጵያ አይብ፤ ቀጣፍ አድርገው በሞቀው ምግብ ላይ ይጨምሩ።',
  },
];

const F: IngredientSpec[] = [
  {
    key: 'olive_oil', name: 'Olive oil, extra virgin', nameAm: 'የዘይቱን ዘይት', category: 'Fats & Oils',
    n: [884, 0, 0, 100, 0, 0, 13.8, 0, 0, 2, 1, 1, 0.56, 0, 0, 0, 0, 0, 0, 0, 0],
    price: 900, yieldPct: 100, portion: ['1 tablespoon olive oil', '1 የሾርባ ማንኪያ የዘይቱን ዘይት', 13.5, 13.5],
    colors: ['color_green'],
  },
  {
    key: 'sunflower_oil', name: 'Sunflower oil', nameAm: 'የሰንፍሎወር ዘይት', category: 'Fats & Oils',
    n: [884, 0, 0, 100, 0, 0, 10.3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    price: 450, yieldPct: 100, portion: ['1 tablespoon sunflower oil', '1 የሾርባ ማንኪያ የሰንፍሎወር ዘይት', 13.6, 13.6],
    colors: ['color_yellow'],
  },
  {
    key: 'nug_oil', name: 'Niger seed oil (nug oil)', nameAm: 'የኑግ ዘይት', category: 'Fats & Oils',
    n: [884, 0, 0, 100, 0, 0, 18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    price: 800, yieldPct: 100, portion: ['1 tablespoon nug oil', '1 የሾርባ ማንኪያ የኑግ ዘይት', 13.6, 13.6],
    colors: ['color_yellow'], source: 'efct',
  },
];

const H: IngredientSpec[] = [
  {
    key: 'turmeric_raw', name: 'Turmeric, ground', nameAm: 'እርድ (ተርሜሪክ)', category: 'Herbs & Spices',
    n: [312, 9.74, 67.14, 3.25, 22.7, 3.5, 1.838, 0, 0, 27, 2080, 168, 55, 208, 4.5, 299, 0, 25.9, 0, 0, 39],
    price: 400, yieldPct: 100, portion: ['1 teaspoon ground turmeric', '1 የሻይ ማንኪያ እርድ', 3, 3],
    colors: ['color_yellow'],
  },
  {
    key: 'cumin_raw', name: 'Cumin, ground', nameAm: 'ከሙን (ጥቁር ከሙን)', category: 'Herbs & Spices',
    n: [375, 17.81, 44.24, 22.27, 10.5, 2.25, 1.535, 0, 0, 168, 1788, 931, 66.36, 366, 4.8, 499, 64, 7.7, 0, 0, 10],
    price: 600, yieldPct: 100, portion: ['1 teaspoon ground cumin', '1 የሻይ ማንኪያ ከሙን', 2.1, 2.1],
    colors: ['color_brown'],
  },
  {
    key: 'fenugreek_raw', name: 'Fenugreek seeds', nameAm: 'አብሽ (የፌኑግሪክ ዘር)', category: 'Herbs & Spices',
    n: [323, 23, 58.35, 6.41, 24.6, 0, 1.46, 0, 0, 67, 770, 176, 33.53, 191, 2.5, 296, 30, 3, 0, 0, 57],
    price: 250, yieldPct: 100, portion: ['1 teaspoon fenugreek seeds', '1 የሻይ ማንኪያ አብሽ', 3.7, 3.7],
    colors: ['color_brown'],
  },
  {
    key: 'black_cumin_raw', name: 'Black cumin seeds (tikur azmud)', nameAm: 'ጥቁር አዝሙድ', category: 'Herbs & Spices',
    n: [375, 16, 44, 15, 10, null, 2.5, 0, 0, 50, 900, 200, 8, 300, 4, 500, 20, 2, 0, 0, null],
    price: 450, yieldPct: 100, portion: ['1 teaspoon black cumin', '1 የሻይ ማንኪያ ጥቁር አዝሙድ', 3, 3],
    colors: ['color_black'], source: 'efct',
  },
  {
    key: 'basil_raw', name: 'Basil, fresh', nameAm: 'ባዚል (ትኩስ)', category: 'Herbs & Spices',
    n: [23, 3.15, 2.65, 0.64, 1.6, 0.3, 0.041, 0, 0, 4, 295, 177, 3.17, 64, 0.81, 56, 264, 18, 0, 0, 68],
    price: 300, yieldPct: 70, portion: ['1/4 cup fresh basil leaves', '¼ ኩባያ ትኩስ ባዚል', 6, 9],
    colors: ['color_green'],
  },
  {
    key: 'rosemary_raw', name: 'Rosemary, fresh', nameAm: 'ሮዝሜሪ (ትኩስ)', category: 'Herbs & Spices',
    n: [131, 3.31, 20.7, 5.86, 14.1, 0, 2.838, 0, 0, 26, 668, 317, 6.65, 91, 0.93, 66, 146, 21.8, 0, 0, 109],
    price: 500, yieldPct: 75, portion: ['1 teaspoon fresh rosemary', '1 የሻይ ማንኪያ ትኩስ ሮዝሜሪ', 1.7, 2.3],
    colors: ['color_green'],
  },
  {
    key: 'parsley_raw', name: 'Parsley, fresh', nameAm: 'ቅጠል (ፓርስሊ፣ ትኩስ)', category: 'Herbs & Spices',
    n: [36, 2.97, 6.33, 0.79, 3.3, 0.85, 0.132, 0, 0, 56, 554, 138, 6.2, 50, 1.07, 58, 421, 133, 0, 0, 152],
    price: 250, yieldPct: 75, portion: ['1/4 cup chopped parsley', '¼ ኩባያ የተከረከመ ፓርስሊ', 15, 20],
    colors: ['color_green'],
  },
  {
    key: 'coriander_raw', name: 'Coriander leaves (cilantro), fresh', nameAm: 'የኮሪዳር ቅጠል (ቅርንጫፍ)', category: 'Herbs & Spices',
    n: [23, 2.13, 3.67, 0.52, 2.8, 0.87, 0.014, 0, 0, 46, 521, 67, 1.77, 26, 0.5, 48, 337, 27, 0, 0, 62],
    price: 180, yieldPct: 75, portion: ['1/4 cup chopped cilantro', '¼ ኩባያ የተከረከመ ቅርንጫፍ', 15, 20],
    colors: ['color_green'],
  },
  {
    key: 'berbere_raw', name: 'Berbere spice blend', nameAm: 'በርበሬ (የቅመማ ቅመም ውህደት)', category: 'Herbs & Spices',
    n: [320, 14, 45, 12, 20, 8, 2, 0, 0, 40, 1100, 160, 22, 150, 3.5, 300, 60, 10, 0, 0, 20],
    price: 600, yieldPct: 100, portion: ['1 tablespoon berbere', '1 የሾርባ ማንኪያ በርበሬ', 7, 7],
    colors: ['color_red'], source: 'efct',
  },
];

export const proteinDairyFatSpiceIngredients = [
  ...buildIngredients(P),
  ...buildIngredients(D),
  ...buildIngredients(F),
  ...buildIngredients(H),
];
