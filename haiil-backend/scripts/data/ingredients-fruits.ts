import { buildIngredients, type IngredientSpec } from './seed-types';

// Avocado (Hass) already exists in the base seed; included here as an add-on
// reference is intentionally avoided to keep names unique. All other fruits
// from the requested list are defined below.
const F: IngredientSpec[] = [
  {
    key: 'banana_raw', name: 'Banana, raw', nameAm: 'ሙዝ', category: 'Fruits', addon: true,
    n: [89, 1.09, 22.84, 0.33, 2.6, 12.23, 0.112, 0, 0, 1, 358, 5, 0.26, 27, 0.15, 22, 3, 8.7, 0, 0, 20],
    price: 90, portion: ['1 medium banana, peeled', '1 መካከለኛ ሙዝ (የተጣለ)', 118, 150],
    colors: ['color_yellow'],
  },
  {
    key: 'mango_raw', name: 'Mango, raw', nameAm: 'ማንጎ', category: 'Fruits', addon: true,
    n: [60, 0.82, 14.98, 0.38, 1.6, 13.66, 0.092, 0, 0, 1, 168, 11, 0.16, 10, 0.09, 14, 54, 36.4, 0, 0, 43],
    price: 120, portion: ['1 cup diced mango', '1 ኩባያ የተቀረጸ ማንጎ', 165, 240],
    colors: ['color_orange'],
  },
  {
    key: 'papaya_raw', name: 'Papaya, raw', nameAm: 'ፓፓያ', category: 'Fruits', addon: true,
    n: [43, 0.47, 10.82, 0.26, 1.7, 7.82, 0.081, 0, 0, 8, 182, 20, 0.25, 21, 0.08, 10, 47, 60.9, 0, 0, 37],
    price: 60, portion: ['1 cup diced papaya', '1 ኩባያ የተቀረጸ ፓፓያ', 145, 210],
    colors: ['color_orange'],
  },
  {
    key: 'orange_raw', name: 'Orange, raw', nameAm: 'ብርቱካን', category: 'Fruits', addon: true,
    n: [47, 0.94, 11.75, 0.12, 2.4, 9.35, 0.015, 0, 0, 0, 181, 40, 0.1, 10, 0.07, 14, 11, 53.2, 0, 0, 30],
    price: 90, portion: ['1 medium orange, peeled', '1 መካከለኛ ብርቱካን (የተጣለ)', 131, 170],
    colors: ['color_orange'],
  },
  {
    key: 'mandarin_raw', name: 'Mandarin orange, raw', nameAm: 'ትንሽ ብርቱካን (ማንዳሪን)', category: 'Fruits', addon: true,
    n: [53, 0.81, 13.34, 0.31, 1.8, 10.58, 0.039, 0, 0, 2, 166, 37, 0.15, 12, 0.07, 20, 34, 26.7, 0, 0, 16],
    price: 100, portion: ['1 medium mandarin, peeled', '1 መካከለኛ ማንዳሪን (የተጣለ)', 88, 115],
    colors: ['color_orange'],
  },
  {
    key: 'lemon_raw', name: 'Lemon, raw', nameAm: 'ሎሚ', category: 'Fruits',
    n: [29, 1.1, 9.32, 0.3, 2.8, 2.5, 0.04, 0, 0, 2, 138, 26, 0.6, 8, 0.06, 16, 1, 53, 0, 0, 11],
    price: 80, portion: ['1 medium lemon, juice and zest', '1 መካከለኛ ሎሚ', 60, 85],
    colors: ['color_yellow'],
  },
  {
    key: 'lime_raw', name: 'Lime, raw', nameAm: 'ኖራ ሎሚ', category: 'Fruits',
    n: [30, 0.7, 10.54, 0.2, 2.8, 1.69, 0.022, 0, 0, 2, 102, 33, 0.6, 6, 0.11, 18, 2, 29.1, 0, 0, 8],
    price: 100, portion: ['1 medium lime, juice', '1 መካከለኛ ኖራ ሎሚ', 44, 67],
    colors: ['color_green'],
  },
  {
    key: 'guava_raw', name: 'Guava, raw', nameAm: 'ዘይቱን', category: 'Fruits', addon: true,
    n: [68, 2.55, 14.32, 0.95, 5.4, 8.92, 0.272, 0, 0, 2, 417, 18, 0.26, 22, 0.23, 40, 31, 228, 0, 0, 49],
    price: 70, portion: ['1 medium guava, peeled', '1 መካከለኛ ዘይቱን (የተጣለ)', 90, 120],
    colors: ['color_pink'],
  },
  {
    key: 'pineapple_raw', name: 'Pineapple, raw', nameAm: 'አናናስ', category: 'Fruits', addon: true,
    n: [50, 0.54, 13.12, 0.12, 1.4, 9.85, 0.009, 0, 0, 1, 109, 13, 0.29, 12, 0.12, 8, 3, 47.8, 0, 0, 18],
    price: 150, portion: ['1 cup diced pineapple', '1 ኩባያ የተቀረጸ አናናስ', 165, 290],
    colors: ['color_yellow'],
  },
  {
    key: 'watermelon_raw', name: 'Watermelon, raw', nameAm: 'ሀብሀብ', category: 'Fruits', addon: true,
    n: [30, 0.61, 7.55, 0.15, 0.4, 6.2, 0.016, 0, 0, 1, 112, 7, 0.24, 10, 0.1, 11, 28, 8.1, 0, 0, 3],
    price: 30, portion: ['1 cup diced watermelon', '1 ኩባያ የተቀረጸ ሀብሀብ', 152, 250],
    colors: ['color_red'],
  },
  {
    key: 'apple_raw', name: 'Apple, with skin, raw', nameAm: 'ፖም', category: 'Fruits', addon: true,
    n: [52, 0.26, 13.81, 0.17, 2.4, 10.39, 0.028, 0, 0, 1, 107, 6, 0.12, 5, 0.04, 11, 3, 4.6, 0, 0, 3],
    price: 180, portion: ['1 medium apple, cored', '1 መካከለኛ ፖም', 182, 200],
    colors: ['color_red'],
  },
  {
    key: 'strawberry_raw', name: 'Strawberry, raw', nameAm: 'እንጆሪ', category: 'Fruits', addon: true,
    n: [32, 0.67, 7.68, 0.3, 2, 4.89, 0.015, 0, 0, 1, 153, 16, 0.41, 13, 0.14, 24, 1, 58.8, 0, 0, 24],
    price: 380, portion: ['1 cup sliced strawberries', '1 ኩባያ የተቀረጸ እንጆሪ', 152, 170],
    colors: ['color_red'],
  },
  {
    key: 'dates_raw', name: 'Dates, Medjool, raw', nameAm: 'የዘንባባ ፍሬ (ዴትስ)', category: 'Fruits', addon: true,
    n: [277, 1.81, 74.97, 0.15, 6.7, 66.47, 0.032, 0, 0, 1, 696, 64, 0.9, 54, 0.44, 62, 0, 0, 0, 0, 15],
    price: 450, portion: ['2 Medjool dates, pitted', '2 የዘንባባ ፍሬ', 48, 54],
    colors: ['color_brown'],
  },
];

export const fruitIngredients = buildIngredients(F);
