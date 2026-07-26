# ⚡ 00 — Algorithm Quick Reference: All Numbers the AI Needs

> **THIS IS THE MOST IMPORTANT FILE.** Every number, ratio, and rule here is directly pluggable into the Haiil nutrition suggestion algorithm. All values are sourced from ISSN, NIH, Harvard, and peer-reviewed journals — reliability TIER 1.

---

## SECTION A — BMR CALCULATION

### Formula: Mifflin-St Jeor (Most Accurate — Use This)
```
Male:   BMR = (10 × weight_kg) + (6.25 × height_cm) − (5 × age) + 5
Female: BMR = (10 × weight_kg) + (6.25 × height_cm) − (5 × age) − 161
```
**Source:** Mifflin et al., American Journal of Clinical Nutrition, 1990
→ [https://pubmed.ncbi.nlm.nih.gov/2305711/](https://pubmed.ncbi.nlm.nih.gov/2305711/)

---

## SECTION B — TDEE CALCULATION

### Formula: TDEE = BMR × Activity Multiplier

| fitness_level (1–10) | Activity Level | Multiplier |
|---------------------|----------------|------------|
| 1–2 | Sedentary | **1.2** |
| 3–4 | Lightly active | **1.375** |
| 5–6 | Moderately active | **1.55** |
| 7–8 | Very active | **1.725** |
| 9–10 | Extra active | **1.9** |

---

## SECTION C — GOAL CALORIE ADJUSTMENT

| Goal | Calorie Adjustment | Notes |
|------|-------------------|-------|
| `fat_loss` | TDEE − **500 kcal** | 0.5 kg/week fat loss rate |
| `muscle_gain` | TDEE + **300 kcal** | Lean bulk — minimizes fat gain |
| `maintenance` | TDEE (no change) | Body recomposition possible |

**Source:** ISSN Position Stand: Diets and Body Composition (2017)
→ [https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0174-y](https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0174-y)

---

## SECTION D — DAILY MACRO TARGETS

### Protein (g/day) — by goal and body weight
| Goal | Protein (g per kg body weight) | Example: 75kg person |
|------|-------------------------------|----------------------|
| `fat_loss` | **2.2 – 2.4 g/kg** | 165 – 180g/day |
| `muscle_gain` | **1.8 – 2.2 g/kg** | 135 – 165g/day |
| `maintenance` | **1.6 – 1.8 g/kg** | 120 – 135g/day |

**Source:** Morton et al., British Journal of Sports Medicine, 2018
→ [https://pubmed.ncbi.nlm.nih.gov/28698222/](https://pubmed.ncbi.nlm.nih.gov/28698222/)

### Fat (% of total calories)
| Goal | Fat % | Notes |
|------|--------|-------|
| `fat_loss` | **30%** | Higher fat → better satiety during deficit |
| `muscle_gain` | **25%** | Standard; supports testosterone |
| `maintenance` | **25–30%** | Flexible |

### Carbohydrates (fill remaining calories)
```
Carb calories = Total calories − (protein_g × 4) − (fat_calories)
Carb grams    = Carb calories ÷ 4
```

---

## SECTION E — MEAL SPLIT RATIOS

### 3 Meals/Day
| Meal | Calorie % | Notes |
|------|-----------|-------|
| Breakfast | **30%** | Start day with protein |
| Lunch | **40%** | Largest meal — midday |
| Dinner | **30%** | Keep lighter for sleep quality |

### 4 Meals/Day
| Meal | Calorie % |
|------|-----------|
| Breakfast | 25% |
| Snack | 15% |
| Lunch | 35% |
| Dinner | 25% |

### 5 Meals/Day
| Meal | Calorie % |
|------|-----------|
| Breakfast | 20% |
| Snack 1 | 10% |
| Lunch | 30% |
| Snack 2 | 10% |
| Dinner | 30% |

**Source:** Areta et al., Journal of Physiology, 2013
→ [https://pubmed.ncbi.nlm.nih.gov/23459753/](https://pubmed.ncbi.nlm.nih.gov/23459753/)

---

## SECTION F — PROTEIN PER MEAL (MPS TRIGGER RULE)

The minimum protein dose per meal to maximally trigger Muscle Protein Synthesis (MPS):

| Body Weight | Min Protein Per Meal |
|-------------|---------------------|
| 50–65 kg | **20g** |
| 65–80 kg | **25–30g** |
| 80–100 kg | **30–40g** |
| > 100 kg | **40g** |

> ⚠️ **Algorithm Rule:** Every meal must include at least 20g protein. Below this, MPS is submaximally triggered.

**Source:** Witard et al., American Journal of Clinical Nutrition, 2014
→ [https://pubmed.ncbi.nlm.nih.gov/24257722/](https://pubmed.ncbi.nlm.nih.gov/24257722/)

---

## SECTION G — LEUCINE THRESHOLD (mTOR TRIGGER)

Leucine is the key amino acid that activates mTORC1 (muscle protein synthesis switch).

| Condition | Leucine Needed Per Meal |
|-----------|------------------------|
| Young adults (< 40) | **2.5 – 3.0g** |
| Older adults (> 60) | **3.0 – 4.0g** |

### Leucine Content of Foods in Haiil Database
| Food | Leucine per Serving | Hits Threshold? |
|------|--------------------|--------------------|
| Chicken Breast (120g) | **3.1g** | ✅ Yes |
| Egg × 3 large | **1.6g** | ⚠️ Only with other protein |
| Egg × 4 large | **2.2g** | ⚠️ Borderline |
| Milk (1 cup, 244ml) | **0.9g** | ❌ Alone — pair with food |
| Yogurt (1 cup, 245g) | **0.9g** | ❌ Alone — pair |
| Lentil Stew 200g | **1.4g** | ❌ Combine with eggs/chicken |
| Injera (1 roll) | **0.8g** | ❌ Carb only |
| Banana | **~0.08g** | ❌ Carb only |

> 💡 **Algorithm Rule:** If a meal's combined leucine < 2.5g, add an egg or increase chicken portion.

**Source:** Norton & Layman, Journal of Nutrition, 2006
→ [https://pubmed.ncbi.nlm.nih.gov/16365093/](https://pubmed.ncbi.nlm.nih.gov/16365093/)

---

## SECTION H — FOOD QUALITY SCORING WEIGHTS (for AI Score Engine)

When scoring foods (0–100) for a user, apply these weights:

| Factor | Weight | How to Apply |
|--------|--------|-------------|
| **Goal alignment score** | ×0.25 | Use `food_goal_scores` from DB |
| **Cultural match** | +15 pts | If `food_culture` matches user `food_culture` |
| **Seasonal match** | +10 pts | If current month in `in_season_months` |
| **Variety penalty** | −30 pts per recent use | Per occurrence in `recentFoodsTracker` |
| **Leucine density** | +10 pts | If food leucine ≥ 1.5g per default portion |
| **Fiber density** | +5 pts | If dietary fiber ≥ 5g per portion |
| **Anti-inflammatory** | +5 pts | Tag: `anti_inflammatory` in food tags |

---

## SECTION I — MEAL TYPE SUITABILITY RULES

### Breakfast Rules (scientific basis)
- **High protein** (≥ 25g) → reduces cravings and total calorie intake across the day
- **Moderate carbs** → complex, low GI preferred (injera, oats, eggs)
- **Avoid high sugar** at breakfast — spikes insulin, causes mid-morning energy crash
- Best breakfast protein sources: **Eggs, milk, yogurt**

### Lunch Rules
- **Largest meal of day** — 35–40% of calories
- Peak insulin sensitivity at midday → best time for larger carb portions
- High carb + protein combo → maximizes glycogen + muscle repair
- Best: **Chicken + injera + lentils + vegetables**

### Dinner Rules
- **Lower carb than lunch** — circadian insulin sensitivity decreases in evening
- **Keep protein high** — prevents overnight catabolism
- Avoid very high calorie dinners — may disrupt sleep and GH release
- Best: **Chicken or eggs + vegetables + small portion injera**

### Snack Rules
- Must hit **≥ 10g protein** to serve as a meaningful protein pulse
- Best: **Eggs, yogurt, lentils**
- Pre-workout snack (30–60 min): **Simple carbs only** (banana, dates)
- Pre-sleep snack: **Casein protein** (yogurt, milk) — prevents overnight muscle breakdown

---

## SECTION J — MACRO DENSITY CLASSIFICATION (for Food Filtering)

Used by `food-filter.service.ts` and `meal-generator.service.ts`:

| Classification | Threshold | Examples |
|---------------|-----------|---------|
| **High protein food** | protein_density > 0.4 | Chicken, eggs, lentils, milk |
| **High carb food** | carb_density > 0.4 | Injera, banana, rice, bread |
| **High fat food** | fat_density > 0.4 | Nuts, oils, fatty meat |
| **Balanced food** | No single macro > 0.4 | Yogurt, whole milk |

---

## SECTION K — DIETARY RESTRICTION HANDLING

### Allergen Logic
- If `userProfile.allergies` contains an allergen name → filter ALL foods with that `allergen_id`
- Common allergens: gluten, dairy, egg, nuts, fish, soy

### Disliked Foods Logic
- If `userProfile.disliked_foods` contains food name → score = 0, exclude from selection
- Allow re-suggestion after 7 days (refresh dislike cache)

### Dietary Restrictions (Tags)
| Tag | Rule |
|-----|------|
| `vegan` | Exclude all animal products |
| `vegetarian` | Exclude meat and fish; allow eggs/dairy |
| `halal` | Exclude pork and alcohol-based products |
| `gluten_free` | Exclude wheat, barley, rye; **keep injera (teff is GF)** |

---

## SECTION L — HYDRATION TARGETS (for daily plan context)

| Activity Level | Daily Water Target |
|---------------|-------------------|
| Sedentary | 2.5L |
| Lightly active | 3.0L |
| Moderately active | 3.5L |
| Very active | 4.0L + electrolytes |

> **Algorithm note:** Add hydration reminder messages to meal plans for users with `fitness_level ≥ 7`.

---

## SECTION M — GOAL-SPECIFIC FOOD PRIORITY LIST

### `muscle_gain` — Prioritize These Foods
1. Chicken Breast — hits leucine threshold, very high protein density
2. Eggs — complete protein (DIAAS 1.13), versatile
3. Whole Milk — dual whey+casein, easy calories
4. Lentil Stew — plant protein + fiber + minerals
5. Injera — complex carb base, low GI, Ethiopian-native
6. Yogurt — casein, probiotics, calcium
7. Banana — pre-workout carb, potassium

### `fat_loss` — Prioritize These Foods
1. Eggs (fewer yolks) — high protein, moderate calories
2. Lentils — high fiber → satiety, high protein for calories
3. Vegetables (gomen, cabbage, tomato) — high volume, low calorie
4. Chicken Breast — lean protein, no carbs
5. Yogurt (plain) — high protein, casein for satiety
6. Injera (smaller portions) — complex carb; keep to 1 roll
7. Banana (1 max) — natural sugar; pre-workout only

### `maintenance` — Balance of Both
- No strong restrictions, use score-based selection
- Rotate cultural foods to maximize variety

---

## SECTION N — CALORIE ACCURACY NOTES

```javascript
// Calories per macro gram (always use these):
protein_kcal_per_g  = 4
carbs_kcal_per_g    = 4
fat_kcal_per_g      = 9
alcohol_kcal_per_g  = 7  // if needed

// Rounding rule:
// Round total daily calories to nearest 50
// Round per-meal calories to nearest 10
// Round macro grams to nearest 1g
```

---

## SECTION O — RELIABILITY TIER REFERENCE

| Claim Type | Reliability | Source |
|-----------|-------------|--------|
| BMR formula (Mifflin-St Jeor) | ⭐⭐⭐⭐⭐ | 1990 AJCN peer-reviewed |
| TDEE activity multipliers | ⭐⭐⭐⭐⭐ | Standard exercise physiology |
| Protein targets (1.6–2.4g/kg) | ⭐⭐⭐⭐⭐ | ISSN Position Stand 2017 |
| Leucine threshold (2.5–3g) | ⭐⭐⭐⭐⭐ | Norton & Layman 2006 |
| Calorie deficit for fat loss | ⭐⭐⭐⭐⭐ | 7700 kcal/kg fat standard |
| Meal split ratios | ⭐⭐⭐⭐ | Strong evidence; not absolute |
| Food culture scoring boost | ⭐⭐⭐ | Adherence-based reasoning |
| Anti-inflammatory tag bonus | ⭐⭐⭐ | Epidemiological evidence |
| Seasonal food bonus | ⭐⭐ | Nutritional + adherence rationale |

---

*This file should be the primary reference when modifying the nutrition AI. Updated: 2026-07-26.*
