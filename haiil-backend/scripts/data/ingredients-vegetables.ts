import { buildIngredients, type IngredientSpec } from './seed-types';

const V: IngredientSpec[] = [
  {
    key: 'garlic_raw', name: 'Garlic, raw', nameAm: 'ነጭ ሽንኩርት', category: 'Vegetables',
    n: [149, 6.36, 33.06, 0.5, 2.1, 1.0, 0.089, 0, 0, 17, 401, 181, 1.7, 25, 1.16, 153, 0, 31.2, 0, 0, 3],
    price: 220, yieldPct: 87, colors: ['color_white'],
  },
  {
    key: 'ginger_raw', name: 'Ginger root, raw', nameAm: 'ዝንጅብል', category: 'Vegetables',
    n: [80, 1.82, 17.77, 0.75, 2, 1.7, 0.203, 0, 0, 13, 415, 16, 0.6, 43, 0.34, 34, 0, 5, 0, 0, 11],
    price: 180, yieldPct: 85, colors: ['color_yellow'],
  },
  {
    key: 'cabbage_raw', name: 'Cabbage, green, raw', nameAm: 'ጥቅል ጎመን', category: 'Vegetables',
    n: [25, 1.28, 5.8, 0.1, 2.5, 1.9, 0.034, 0, 0, 18, 170, 40, 0.47, 12, 0.18, 26, 5, 36.6, 0, 0, 43],
    price: 40, yieldPct: 80, colors: ['color_green'],
  },
  {
    key: 'collard_greens_raw', name: 'Collard greens, raw', nameAm: 'ጎመን (አረም)', category: 'Vegetables',
    n: [32, 3.02, 5.42, 0.61, 4, 0.46, 0.055, 0, 0, 20, 213, 232, 0.47, 27, 0.21, 58, 251, 35.3, 0, 0, 129],
    price: 35, yieldPct: 75, colors: ['color_green'],
  },
  {
    key: 'swiss_chard_raw', name: 'Swiss chard, raw', nameAm: 'ቆስጣ (ስዊዝ ቻርድ)', category: 'Vegetables',
    n: [19, 1.8, 3.74, 0.2, 1.6, 1.34, 0.03, 0, 0, 213, 379, 51, 1.8, 81, 0.36, 46, 306, 30, 0, 0, 14],
    price: 35, yieldPct: 75, colors: ['color_green'],
  },
  {
    key: 'spinach_raw', name: 'Spinach, raw', nameAm: 'ቂምቅም (ስፒናች)', category: 'Vegetables',
    n: [23, 2.86, 3.63, 0.39, 2.2, 0.42, 0.063, 0, 0, 79, 558, 99, 2.71, 79, 0.53, 49, 469, 28.1, 0, 0, 194],
    price: 45, yieldPct: 80, colors: ['color_green'],
  },
  {
    key: 'lettuce_raw', name: 'Lettuce, romaine, raw', nameAm: 'ሰላጣ (ሮማይን)', category: 'Vegetables',
    n: [17, 1.23, 3.29, 0.3, 2.1, 1.19, 0.039, 0, 0, 28, 247, 33, 0.97, 14, 0.23, 30, 218, 4, 0, 0, 136],
    price: 60, yieldPct: 85, colors: ['color_green'],
  },
  {
    key: 'cucumber_raw', name: 'Cucumber, with peel, raw', nameAm: 'ኪያር', category: 'Vegetables',
    n: [15, 0.65, 3.63, 0.11, 0.5, 1.67, 0.037, 0, 0, 2, 147, 16, 0.28, 13, 0.2, 24, 5, 2.8, 0, 0, 7],
    price: 55, yieldPct: 95, colors: ['color_green'],
  },
  {
    key: 'beetroot_raw', name: 'Beetroot, raw', nameAm: 'ቀይ ስር', category: 'Vegetables',
    n: [43, 1.61, 9.56, 0.17, 2.8, 6.76, 0.027, 0, 0, 78, 325, 16, 0.8, 23, 0.35, 40, 2, 4.9, 0, 0, 109],
    price: 45, yieldPct: 80, colors: ['color_red'],
  },
  {
    key: 'green_pepper_raw', name: 'Green bell pepper, raw', nameAm: 'አረንጓዴ ቃርያ', category: 'Vegetables',
    n: [20, 0.86, 4.64, 0.17, 1.7, 2.4, 0.058, 0, 0, 3, 175, 10, 0.34, 10, 0.13, 20, 18, 80.4, 0, 0, 10],
    price: 90, yieldPct: 82, colors: ['color_green'],
  },
  {
    key: 'green_chili_raw', name: 'Green chili pepper, raw', nameAm: 'አረንጓዴ ብርቱካን ሚጥሚጣ', category: 'Vegetables',
    n: [40, 1.87, 8.81, 0.44, 1.5, 5.1, 0.042, 0, 0, 7, 340, 18, 1.24, 25, 0.3, 46, 59, 242, 0, 0, 23],
    price: 90, yieldPct: 88, colors: ['color_green'],
  },
  {
    key: 'green_beans_raw', name: 'Green beans, raw', nameAm: 'ፎሶሊያ (አረንጓዴ ባቄላ)', category: 'Vegetables',
    n: [31, 1.83, 6.97, 0.22, 2.7, 3.26, 0.05, 0, 0, 6, 209, 37, 1.03, 25, 0.24, 38, 35, 16.3, 0, 0, 33],
    price: 85, yieldPct: 88, colors: ['color_green'],
  },
  {
    key: 'broccoli_raw', name: 'Broccoli, raw', nameAm: 'ብሮኮሊ', category: 'Vegetables',
    n: [34, 2.82, 6.64, 0.37, 2.6, 1.7, 0.039, 0, 0, 33, 316, 47, 0.73, 21, 0.41, 66, 31, 89.2, 0, 0, 63],
    price: 140, yieldPct: 70, colors: ['color_green'],
  },
  {
    key: 'cauliflower_raw', name: 'Cauliflower, raw', nameAm: 'አበባ ጎመን (ካሊፍላወር)', category: 'Vegetables',
    n: [25, 1.92, 4.97, 0.28, 2, 1.91, 0.13, 0, 0, 30, 299, 22, 0.42, 15, 0.27, 44, 0, 48.2, 0, 0, 57],
    price: 110, yieldPct: 65, colors: ['color_white'],
  },
  {
    key: 'zucchini_raw', name: 'Zucchini, raw', nameAm: 'ዙኪኒ', category: 'Vegetables',
    n: [17, 1.21, 3.11, 0.32, 1, 2.5, 0.084, 0, 0, 8, 261, 16, 0.37, 18, 0.32, 38, 10, 17.9, 0, 0, 24],
    price: 70, yieldPct: 90, colors: ['color_green'],
  },
  {
    key: 'eggplant_raw', name: 'Eggplant, raw', nameAm: 'ኤግፕላንት (ባዝልጃን)', category: 'Vegetables',
    n: [25, 0.98, 5.88, 0.18, 3, 3.53, 0.034, 0, 0, 2, 229, 9, 0.23, 14, 0.16, 24, 3, 2.2, 0, 0, 22],
    price: 65, yieldPct: 85, colors: ['color_purple'],
  },
  {
    key: 'pumpkin_raw', name: 'Pumpkin, raw', nameAm: 'ዱባ', category: 'Vegetables',
    n: [26, 1, 6.5, 0.1, 0.5, 2.76, 0.052, 0, 0, 1, 340, 21, 0.8, 12, 0.32, 44, 426, 9, 0, 0, 16],
    price: 35, yieldPct: 70, colors: ['color_orange'],
  },
  {
    key: 'mushroom_raw', name: 'Mushrooms, white, raw', nameAm: 'እንጉዳይ', category: 'Vegetables',
    n: [22, 3.09, 3.26, 0.34, 1, 1.98, 0.05, 0, 0, 5, 318, 3, 0.5, 9, 0.52, 86, 0, 2.1, 7, 0.04, 17],
    price: 160, yieldPct: 95, colors: ['color_brown'],
  },
  {
    key: 'moringa_raw', name: 'Moringa leaves, raw', nameAm: 'ሸፈራ ቅጠል (ሞሪንጋ)', category: 'Vegetables',
    n: [64, 9.4, 8.28, 1.4, 2, 0, 0.2, 0, 0, 9, 337, 185, 4, 42, 0.6, 112, 378, 51.7, 0, 0, 40],
    price: 120, yieldPct: 70, colors: ['color_green'], source: 'efct',
    desc: 'Fresh moringa (drumstick) leaves; strip leaves from stems, rinse and cook.',
    descAm: 'ትኩስ የሸፈራ ቅጠል፤ ከቅርንጫፉ ለይተው አጥበው ያብስሉ።',
  },
];

export const vegetableIngredients = buildIngredients(V);
