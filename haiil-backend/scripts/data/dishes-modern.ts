import { FINAL_WEIGHT_SOURCE, type SeedPrepared } from './seed-types';

const dishPortion = (grams: number) => [
  {
    name: `1 serving (${grams} g cooked)`,
    name_am: `1 ክፍል (${grams} ግራም የበሰለ)`,
    type: 'edible' as const,
    grams,
    is_default: true,
  },
];

export const modernDishes: SeedPrepared[] = [
  {
    key: 'oats_banana_porridge',
    name: 'Oat Porridge with Banana & Milk',
    name_am: 'የአጃ ገንፎ ከሙዝና ወተት ጋር',
    category: 'Prepared Foods',
    description:
      'Rolled oats cooked in milk and topped with banana and dates. Serve 300 g per bowl.',
    description_am:
      'የተጠበበ አጃ በወተት ተበስሎ ከሙዝና ከዘንባባ ፍሬ ጋር የቀረበ። ለአንድ ሳህን 300 ግራም።',
    servings: 2,
    final_weight_g: 600,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 5,
    cook_time_min: 10,
    difficulty: 'easy',
    lines: [
      { ref: 'oats_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'base' },
      { ref: 'milk_whole', quantity: 300, unit: 'g', grams_equivalent: 300, weight_basis: 'edible', role: 'liquid' },
      { ref: 'banana_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'fruit' },
      { ref: 'dates_raw', quantity: 30, unit: 'g', grams_equivalent: 30, weight_basis: 'edible', role: 'fruit' },
      { ref: 'salt', quantity: 1, unit: 'g', grams_equivalent: 1, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Slice the banana and chop the dates. Combine oats, milk, salt and 200 ml water in a pot.',
        instruction_am: 'ሙዙን ይቁረጡ የዘንባባ ፍሬውንም ይከርክሙ። አጃውን፣ ወተቱን፣ ጨውና 200 ሚሊ ሊትር ውሃ በድስት ያዋህዱ።',
        duration_minutes: 3,
      },
      {
        instruction: 'Bring to a gentle boil, stirring, then simmer 6–8 minutes until creamy.',
        instruction_am: 'እየቀላቀሉ ቀስ ብሎ እንዲፈላ ያድርጉ፣ ከዚያ 6–8 ደቂቃ እስኪለሰልስ ያብስሉ።',
        duration_minutes: 8,
      },
      {
        instruction: 'Fold in dates, remove from heat and rest 2 minutes.',
        instruction_am: 'የዘንባባ ፍሬውን ያቀላቅሉ፣ ከእሳት አውጥተው 2 ደቂቃ ያሳርፉ።',
        duration_minutes: 2,
      },
      {
        instruction: 'Weigh the batch (target 600 g), divide into 2 bowls and top with banana.',
        instruction_am: 'ሙሉውን ሚዛን ይለኩ (ግብ 600 ግራም)፣ በ2 ሳህን አካፍለው በሙዝ ላይ ያስቀምጡ።',
        duration_minutes: 2,
      },
    ],
    portions: dishPortion(300),
  },
  {
    key: 'teff_porridge_yogurt',
    name: 'Teff Porridge with Yogurt & Dates',
    name_am: 'የጤፍ ገንፎ ከእርጎና ዘንባባ ጋር',
    category: 'Prepared Foods',
    description:
      'Whole-grain teff cooked with milk, finished with plain yogurt and dates. Serve 280 g per bowl.',
    description_am:
      'ሙሉ ጤፍ በወተት ተበስሎ በእርጎና በዘንባባ ፍሬ የተጌጠ። ለአንድ ሳህን 280 ግራም።',
    servings: 2,
    final_weight_g: 560,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 5,
    cook_time_min: 20,
    difficulty: 'medium',
    lines: [
      { ref: 'teff_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'base' },
      { ref: 'milk_whole', quantity: 250, unit: 'g', grams_equivalent: 250, weight_basis: 'edible', role: 'liquid' },
      { ref: 'yogurt_ergo', quantity: 80, unit: 'g', grams_equivalent: 80, weight_basis: 'edible', role: 'dairy' },
      { ref: 'dates_raw', quantity: 25, unit: 'g', grams_equivalent: 25, weight_basis: 'edible', role: 'fruit' },
      { ref: 'salt', quantity: 1, unit: 'g', grams_equivalent: 1, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Rinse teff and chop dates. Bring milk, teff, salt and 180 ml water to a boil, whisking.',
        instruction_am: 'ጤፉን ያጠቡ ዘንባባውንም ይከርክሙ። ወተቱን፣ ጤፉን፣ ጨውና 180 ሚሊ ሊትር ውሃ እያንቀሳቀሱ አፍልተው ያብስሉ።',
        duration_minutes: 4,
      },
      {
        instruction: 'Lower heat and simmer 15 minutes, whisking often, until thick and porridge-like.',
        instruction_am: 'እሳቱን አቅልለው 15 ደቂቃ እያንቀሳቀሱ እስኪወፍር ያብስሉ።',
        duration_minutes: 15,
      },
      {
        instruction: 'Stir in dates, remove from heat and cool 2 minutes. Weigh (target 560 g).',
        instruction_am: 'ዘንባባውን ያቀላቅሉ፣ ከእሳት አውጥተው 2 ደቂቃ ያቀዘቅዙ። ሚዛን ይለኩ (ግብ 560 ግራም)።',
        duration_minutes: 3,
      },
      {
        instruction: 'Divide into 2 bowls and spoon yogurt over each serving.',
        instruction_am: 'በ2 ሳህን አካፍለው በላዩ እርጎ ይጨምሩ።',
        duration_minutes: 2,
      },
    ],
    portions: dishPortion(280),
  },
  {
    key: 'egg_spinach_scramble',
    name: 'Egg & Spinach Scramble',
    name_am: 'የእንቁላልና ስፒናች እርባታ',
    category: 'Prepared Foods',
    description:
      'Whisked eggs scrambled with spinach, tomato and onion in a little oil. Serve 150 g per plate.',
    description_am:
      'የተደቀቀ እንቁላል ከስፒናች፣ ቲማቲምና ሽንኩርት ጋር በትንሽ ዘይት የተረባ። ለአንድ ሳህን 150 ግራም።',
    servings: 2,
    final_weight_g: 300,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 8,
    cook_time_min: 8,
    difficulty: 'easy',
    lines: [
      { ref: 'egg_raw', quantity: 150, unit: 'g', grams_equivalent: 150, weight_basis: 'edible', role: 'protein' },
      { ref: 'spinach_raw', quantity: 100, unit: 'g', grams_equivalent: 100, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'tomato_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'onion_raw', quantity: 40, unit: 'g', grams_equivalent: 40, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'oil', quantity: 12, unit: 'g', grams_equivalent: 12, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 2, unit: 'g', grams_equivalent: 2, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Whisk eggs with salt. Chop spinach, tomato and onion.',
        instruction_am: 'እንቁላሉን ከጨው ጋር ያደቅቁ። ስፒናቹን፣ ቲማቲሙንና ሽንኩርቱን ይከርክሙ።',
        duration_minutes: 6,
      },
      {
        instruction: 'Heat oil in a non-stick pan; sauté onion and tomato for 3 minutes, then add spinach until wilted.',
        instruction_am: 'በማይንጠበቅ መጥበሻ ውስጥ ዘይቱን ያሞቁ፣ ሽንኩርትና ቲማቲሙን 3 ደቂቃ ይቅበሩ፣ ከዚያ ስፒናቹን እስኪደክም ይጨምሩ።',
        duration_minutes: 4,
      },
      {
        instruction: 'Pour in eggs, lower heat and fold gently until just set. Weigh (target 300 g) and serve.',
        instruction_am: 'እንቁላሉን አፍስሰው እሳቱን አቅልለው እስኪዘጋጅ በቀስታ ያቀላቅሉ። ሚዛን ይለኩ (ግብ 300 ግራም) አቅርቡ።',
        duration_minutes: 4,
      },
    ],
    portions: dishPortion(150),
  },
  {
    key: 'lentil_pumpkin_stew',
    name: 'Lentil & Pumpkin Stew',
    name_am: 'የምስርና ዱባ ወጥ',
    category: 'Prepared Foods',
    description:
      'Red lentils and pumpkin simmered with onion, garlic, ginger and turmeric. Serve 187 g per bowl.',
    description_am:
      'ቀይ ምስርና ዱባ በሽንኩርት፣ ነጭ ሽንኩርት፣ ዝንጅብልና እርድ የተበሰሉ። ለአንድ ሳህን 187 ግራም።',
    servings: 3,
    final_weight_g: 560,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 10,
    cook_time_min: 30,
    difficulty: 'easy',
    lines: [
      { ref: 'lentils_raw', quantity: 130, unit: 'g', grams_equivalent: 130, weight_basis: 'edible', role: 'base' },
      { ref: 'pumpkin_raw', quantity: 200, unit: 'g', grams_equivalent: 200, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'onion_raw', quantity: 70, unit: 'g', grams_equivalent: 70, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'garlic_raw', quantity: 10, unit: 'g', grams_equivalent: 10, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'ginger_raw', quantity: 8, unit: 'g', grams_equivalent: 8, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'turmeric_raw', quantity: 3, unit: 'g', grams_equivalent: 3, weight_basis: 'edible', role: 'spice' },
      { ref: 'oil', quantity: 20, unit: 'g', grams_equivalent: 20, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 3, unit: 'g', grams_equivalent: 3, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Rinse lentils. Peel and cube pumpkin; chop onion, garlic and ginger.',
        instruction_am: 'ምስሩን ያጠቡ። ዱባውን አጥፍተው ይቅርጡ፤ ሽንኩርት፣ ነጭ ሽንኩርትና ዝንጅብል ይከርክሙ።',
        duration_minutes: 8,
      },
      {
        instruction: 'Sauté onion, garlic, ginger and turmeric in oil for 4 minutes. Add pumpkin and cook 3 minutes.',
        instruction_am: 'ሽንኩርት፣ ነጭ ሽንኩርት፣ ዝንጅብልና እርድን በዘይት 4 ደቂቃ ይቅበሩ። ዱባውን ጨምረው 3 ደቂቃ ያብስሉ።',
        duration_minutes: 7,
      },
      {
        instruction: 'Add lentils, salt and 450 ml water. Simmer covered for 20 minutes until both are tender.',
        instruction_am: 'ምስሩን፣ ጨውና 450 ሚሊ ሊትር ውሃ ጨምረው ክደን 20 ደቂቃ እስኪለሰልስ ያብስሉ።',
        duration_minutes: 20,
      },
      {
        instruction: 'Mash a few pumpkin cubes for body, weigh (target 560 g) and portion into 3 bowls.',
        instruction_am: 'ጥቂት የዱባ ቁርጥራጮችን ይጭጩ፣ ሚዛን ይለኩ (ግብ 560 ግራም) በ3 ሳህን ያካፍሉ።',
        duration_minutes: 3,
      },
    ],
    portions: dishPortion(187),
  },
  {
    key: 'moringa_vegetable_soup',
    name: 'Moringa & Vegetable Soup',
    name_am: 'የሞሪንጋና አትክልት ሾርባ',
    category: 'Prepared Foods',
    description:
      'Light soup of moringa leaves, carrot, potato, tomato and onion. Serve 180 g per bowl.',
    description_am:
      'ከሞሪንጋ ቅጠል፣ ካሮት፣ ድንች፣ ቲማቲምና ሽንኩርት የተዘጋጀ ቀላል ሾርባ። ለአንድ ሳህን 180 ግራም።',
    servings: 3,
    final_weight_g: 540,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 10,
    cook_time_min: 22,
    difficulty: 'easy',
    lines: [
      { ref: 'moringa_raw', quantity: 80, unit: 'g', grams_equivalent: 80, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'carrot_raw', quantity: 70, unit: 'g', grams_equivalent: 70, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'potato_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'onion_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'tomato_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'garlic_raw', quantity: 8, unit: 'g', grams_equivalent: 8, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'oil', quantity: 15, unit: 'g', grams_equivalent: 15, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 3, unit: 'g', grams_equivalent: 3, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Wash moringa leaves and chop all vegetables into small pieces.',
        instruction_am: 'የሞሪንጋ ቅጠሉን ያጠቡ እና ሁሉንም አትክልቶች በትንሹ ይቁረጡ።',
        duration_minutes: 10,
      },
      {
        instruction: 'Sauté onion and garlic in oil for 3 minutes; add carrot, potato and tomato and cook 4 minutes.',
        instruction_am: 'ሽንኩርትና ነጭ ሽንኩርቱን በዘይት 3 ደቂቃ ይቅበሩ፤ ካሮት፣ ድንችና ቲማቲም ጨምረው 4 ደቂቃ ያብስሉ።',
        duration_minutes: 7,
      },
      {
        instruction: 'Add 500 ml water and salt; simmer 12 minutes until vegetables are tender.',
        instruction_am: '500 ሚሊ ሊትር ውሃና ጨው ጨምረው 12 ደቂቃ እስኪለሰልስ ያብስሉ።',
        duration_minutes: 12,
      },
      {
        instruction: 'Stir in moringa for the last 3 minutes. Weigh (target 540 g) and serve.',
        instruction_am: 'በመጨረሻዎቹ 3 ደቂቃዎች ሞሪንጋውን ጨምሩ። ሚዛን ይለኩ (ግብ 540 ግራም) አቅርቡ።',
        duration_minutes: 3,
      },
    ],
    portions: dishPortion(180),
  },
  {
    key: 'brown_rice_kidney_bean_bowl',
    name: 'Brown Rice & Kidney Bean Bowl',
    name_am: 'ቡናማ ሩዝና ቀይ ቦሎቄ ሳህን',
    category: 'Prepared Foods',
    description:
      'Brown rice and kidney beans simmered with onion, tomato and green pepper. Serve 193 g per bowl.',
    description_am:
      'ቡናማ ሩዝና ቀይ ቦሎቄ ከሽንኩርት፣ ቲማቲምና አረንጓዴ ቃርያ ጋር የተበሰሉ። ለአንድ ሳህን 193 ግራም።',
    servings: 3,
    final_weight_g: 580,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 10,
    cook_time_min: 45,
    difficulty: 'medium',
    lines: [
      { ref: 'brown_rice_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'base' },
      { ref: 'kidney_beans_raw', quantity: 90, unit: 'g', grams_equivalent: 90, weight_basis: 'edible', role: 'legume' },
      { ref: 'onion_raw', quantity: 50, unit: 'g', grams_equivalent: 50, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'tomato_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'green_pepper_raw', quantity: 40, unit: 'g', grams_equivalent: 40, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'oil', quantity: 15, unit: 'g', grams_equivalent: 15, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 3, unit: 'g', grams_equivalent: 3, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Soak kidney beans overnight and drain. Rinse brown rice; chop onion, tomato and green pepper.',
        instruction_am: 'ቀይ ቦሎቄውን ከሌሊቱ አጥርተው ያድርጉና ያጠፉ። ቡናማውን ሩዝ ያጠቡ፤ ሽንኩርት፣ ቲማቲምና ቃርያ ይከርክሙ።',
        duration_minutes: 10,
      },
      {
        instruction: 'Sauté onion and green pepper in oil for 3 minutes; add tomato and cook 3 minutes.',
        instruction_am: 'ሽንኩርትና ቃርያውን በዘይት 3 ደቂቃ ይቅበሩ፤ ቲማቲሙን ጨምረው 3 ደቂቃ ያብስሉ።',
        duration_minutes: 6,
      },
      {
        instruction: 'Add beans and 650 ml water; cook 20 minutes. Add rice and salt; simmer covered 20 minutes.',
        instruction_am: 'ቦሎቄውንና 650 ሚሊ ሊትር ውሃ ጨምረው 20 ደቂቃ ያብስሉ። ሩዙንና ጨው ጨምረው ክደን 20 ደቂቃ ያብስሉ።',
        duration_minutes: 40,
      },
      {
        instruction: 'Rest covered 5 minutes, fluff, weigh (target 580 g) and serve.',
        instruction_am: 'ክደን 5 ደቂቃ ያሳርፉ፣ ያለዝት አድርገው ሚዛን ይለኩ (ግብ 580 ግራም) አቅርቡ።',
        duration_minutes: 5,
      },
    ],
    portions: dishPortion(193),
  },
  {
    key: 'barley_chickpea_pilaf',
    name: 'Barley & Chickpea Pilaf',
    name_am: 'የገብስና ሽምብራ ፒላፍ',
    category: 'Prepared Foods',
    description:
      'Pearl barley and chickpeas pilaf with carrot, onion, garlic and cumin. Serve 173 g per bowl.',
    description_am:
      'የገብስና ሽምብራ ፒላፍ ከካሮት፣ ሽንኩርት፣ ነጭ ሽንኩርትና ከሙን ጋር። ለአንድ ሳህን 173 ግራም።',
    servings: 3,
    final_weight_g: 520,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 10,
    cook_time_min: 35,
    difficulty: 'medium',
    lines: [
      { ref: 'barley_raw', quantity: 120, unit: 'g', grams_equivalent: 120, weight_basis: 'edible', role: 'base' },
      { ref: 'chickpeas_raw', quantity: 70, unit: 'g', grams_equivalent: 70, weight_basis: 'edible', role: 'legume' },
      { ref: 'carrot_raw', quantity: 60, unit: 'g', grams_equivalent: 60, weight_basis: 'edible', role: 'vegetable' },
      { ref: 'onion_raw', quantity: 50, unit: 'g', grams_equivalent: 50, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'garlic_raw', quantity: 8, unit: 'g', grams_equivalent: 8, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'cumin_raw', quantity: 2, unit: 'g', grams_equivalent: 2, weight_basis: 'edible', role: 'spice' },
      { ref: 'oil', quantity: 15, unit: 'g', grams_equivalent: 15, weight_basis: 'edible', role: 'fat' },
      { ref: 'salt', quantity: 3, unit: 'g', grams_equivalent: 3, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Soak chickpeas overnight and drain. Rinse barley; dice carrot and chop onion and garlic.',
        instruction_am: 'ሽምብራውን ከሌሊቱ አጥርተው ያድርጉና ያጠፉ። ገብሱን ያጠቡ፤ ካሮቱን ይቅርጡ ሽንኩርትና ነጭ ሽንኩርት ይከርክሙ።',
        duration_minutes: 10,
      },
      {
        instruction: 'Sauté onion, garlic and cumin in oil for 2 minutes; add carrot and cook 3 minutes.',
        instruction_am: 'ሽንኩርት፣ ነጭ ሽንኩርትና ከሙንን በዘይት 2 ደቂቃ ይቅበሩ፤ ካሮቱን ጨምረው 3 ደቂቃ ያብስሉ።',
        duration_minutes: 5,
      },
      {
        instruction: 'Add barley, chickpeas, salt and 550 ml water. Boil, then simmer covered 30 minutes.',
        instruction_am: 'ገብሱን፣ ሽምብራውን፣ ጨውና 550 ሚሊ ሊትር ውሃ ጨምረው አፍልተው ክደን 30 ደቂቃ ያብስሉ።',
        duration_minutes: 32,
      },
      {
        instruction: 'Rest 5 minutes, fluff with a fork, weigh (target 520 g) and divide into 3 bowls.',
        instruction_am: '5 ደቂቃ ያሳርፉ፣ በሹካ ያለዝት አድርገው ሚዛን ይለኩ (ግብ 520 ግራም) በ3 ሳህን ያካፍሉ።',
        duration_minutes: 5,
      },
    ],
    portions: dishPortion(173),
  },
  {
    key: 'nile_perch_lemon_garlic',
    name: 'Pan-Seared Nile Perch with Lemon & Garlic',
    name_am: 'የናይል ፐርች በሎሚና ነጭ ሽንኩርት',
    category: 'Prepared Foods',
    description:
      'Nile perch fillets seared in olive oil with garlic, lemon and parsley. Serve 140 g per plate.',
    description_am:
      'የናይል ፐርች ፊሌ በዘይቱን ዘይት፣ በነጭ ሽንኩርት፣ በሎሚና በፓርስሊ የተጠበሰ። ለአንድ ሳህን 140 ግራም።',
    servings: 2,
    final_weight_g: 280,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 8,
    cook_time_min: 10,
    difficulty: 'medium',
    lines: [
      { ref: 'nile_perch_raw', quantity: 250, unit: 'g', grams_equivalent: 250, weight_basis: 'edible', role: 'protein' },
      { ref: 'olive_oil', quantity: 15, unit: 'g', grams_equivalent: 15, weight_basis: 'edible', role: 'fat' },
      { ref: 'lemon_raw', quantity: 30, unit: 'g', grams_equivalent: 30, weight_basis: 'edible', role: 'acid' },
      { ref: 'garlic_raw', quantity: 10, unit: 'g', grams_equivalent: 10, weight_basis: 'edible', role: 'aromatic' },
      { ref: 'parsley_raw', quantity: 10, unit: 'g', grams_equivalent: 10, weight_basis: 'edible', role: 'herb' },
      { ref: 'salt', quantity: 2, unit: 'g', grams_equivalent: 2, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Pat the perch fillets dry and season with salt. Mince garlic, grate lemon zest and juice half the lemon; chop parsley.',
        instruction_am: 'የዓሣውን ፊሌ ያድርቁና በጨው ይቀመሙ። ነጭ ሽንኩርቱን ይክትቱ፣ የሎሚውን ልጫል ያርጉና ጭማቂውን ያውጡ፤ ፓርስሊውን ይከርክሙ።',
        duration_minutes: 7,
      },
      {
        instruction: 'Heat olive oil in a skillet over medium-high heat. Sear fillets 3–4 minutes per side.',
        instruction_am: 'የዘይቱን ዘይት በመጥበሻ በመካከለኛ-ከፍተኛ እሳት ያሞቁ። ፊሌውን በእያንዳንዱ ጎን 3–4 ደቂቃ ይጥበሩ።',
        duration_minutes: 8,
      },
      {
        instruction: 'Add garlic for the last minute, then squeeze lemon juice over the fish and scatter parsley.',
        instruction_am: 'በመጨረሻው ደቂቃ ነጭ ሽንኩርቱን ጨምሩ፣ ከዚያ የሎሚ ጭማቂ ከዓሣው ላይ አፍስሰው ፓርስሊ ይነስንሱ።',
        duration_minutes: 2,
      },
      {
        instruction: 'Weigh (target 280 g) and serve 2 portions.',
        instruction_am: 'ሚዛን ይለኩ (ግብ 280 ግራም) በ2 ክፍል ያቅርቡ።',
        duration_minutes: 1,
      },
    ],
    portions: dishPortion(140),
  },
  {
    key: 'millet_porridge_milk_dates',
    name: 'Millet Porridge with Milk, Dates & Flaxseed',
    name_am: 'የዳጉሳ ገንፎ ከወተት፣ ዘንባባና ተልባ ጋር',
    category: 'Prepared Foods',
    description:
      'Millet simmered in milk, sweetened with dates and finished with ground flaxseed. Serve 230 g per bowl.',
    description_am:
      'ዳጉሳ በወተት ተበስሎ በዘንባባ ፍሬ ተጣፍጦ በተፈጨ ተልባ የተጌጠ። ለአንድ ሳህን 230 ግራም።',
    servings: 2,
    final_weight_g: 460,
    final_weight_source: FINAL_WEIGHT_SOURCE,
    prep_time_min: 5,
    cook_time_min: 20,
    difficulty: 'easy',
    lines: [
      { ref: 'millet_raw', quantity: 100, unit: 'g', grams_equivalent: 100, weight_basis: 'edible', role: 'base' },
      { ref: 'milk_whole', quantity: 280, unit: 'g', grams_equivalent: 280, weight_basis: 'edible', role: 'liquid' },
      { ref: 'dates_raw', quantity: 30, unit: 'g', grams_equivalent: 30, weight_basis: 'edible', role: 'fruit' },
      { ref: 'flaxseed_raw', quantity: 10, unit: 'g', grams_equivalent: 10, weight_basis: 'edible', role: 'seed' },
      { ref: 'salt', quantity: 1, unit: 'g', grams_equivalent: 1, weight_basis: 'edible', role: 'seasoning' },
    ],
    steps: [
      {
        instruction: 'Rinse millet and chop dates. Combine millet, milk, salt and 150 ml water in a pot.',
        instruction_am: 'ዳጉሳውን ያጠቡ የዘንባባ ፍሬውንም ይከርክሙ። ዳጉሳውን፣ ወተቱን፣ ጨውና 150 ሚሊ ሊትር ውሃ በድስት ያዋህዱ።',
        duration_minutes: 4,
      },
      {
        instruction: 'Bring to a boil, then simmer covered for 15–18 minutes, stirring until thick.',
        instruction_am: 'አፍልተው ክደን 15–18 ደቂቃ እየቀላቀሉ እስኪወፍር ያብስሉ።',
        duration_minutes: 17,
      },
      {
        instruction: 'Stir in dates and ground flaxseed; rest 2 minutes. Weigh (target 460 g) and serve.',
        instruction_am: 'ዘንባባውንና የተፈጨውን ተልባ ያቀላቅሉ፤ 2 ደቂቃ ያሳርፉ። ሚዛን ይለኩ (ግብ 460 ግራም) አቅርቡ።',
        duration_minutes: 3,
      },
    ],
    portions: dishPortion(230),
  },
];
