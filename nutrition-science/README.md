# 🧬 Haiil Nutrition Science Knowledge Base

> Evidence-based nutrition science organized by **reliability** and **usefulness** for the Haiil AI nutrition suggestion algorithm.

---

## 🏆 HOW TO READ THIS INDEX

Each file is rated on two dimensions:

| Rating | Reliability | Usefulness |
|--------|-------------|------------|
| ⭐⭐⭐⭐⭐ | Peer-reviewed, gold standard | Direct algorithm input |
| ⭐⭐⭐⭐ | Strong evidence, expert consensus | Important context |
| ⭐⭐⭐ | Good evidence, minor debate | Supporting knowledge |
| ⭐⭐ | Emerging evidence | General background |

---

## 🔴 TIER 1 — Algorithm Core (Use These First)
> Highest reliability + directly used in the suggestion engine. **Every AI developer should read these.**

| File | Reliability | Usefulness | What's Inside |
|------|-------------|------------|---------------|
| [**00-algorithm-quick-reference.md**](./00-algorithm-quick-reference.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | **ALL key numbers in one place:** BMR formula, TDEE multipliers, macro targets by goal, leucine threshold, meal splits, food scoring weights, dietary restriction logic |
| [01-core-science.md](./01-core-science.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | BMR/TDEE formulas with full equations, macronutrient science (protein/carbs/fat), thermic effect of food, hydration basics |
| [02-muscle-gain.md](./02-muscle-gain.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | mTOR/leucine mechanism, optimal protein per meal (20–40g), DIAAS protein quality scores, caloric surplus targets, hypertrophy science |
| [03-fat-loss.md](./03-fat-loss.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | Caloric deficit math, metabolic adaptation, muscle preservation during cut, protein targets for fat loss (2.2–2.4g/kg) |
| [06-meal-timing.md](./06-meal-timing.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | Pre/post workout nutrition timing, protein distribution across 3–5 meals, pre-sleep protein (casein), carb periodization rules |

---

## 🟠 TIER 2 — Supporting Science (High Reliability + High Context Value)
> Well-researched files that inform HOW to select foods and build plans. Important for food scoring and meal composition logic.

| File | Reliability | Usefulness | What's Inside |
|------|-------------|------------|---------------|
| [05-ethiopian-foods.md](./05-ethiopian-foods.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | Complete nutritional profile of every Haiil food: injera, teff, lentils, chicken, eggs, milk, yogurt, banana. Leucine per food. Fermentation benefits. Nutrient gaps. |
| [04-micronutrients.md](./04-micronutrients.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | Vitamin D, magnesium, zinc, iron, B vitamins — why they matter for athletes. Daily targets. Food sources. Deficiency risks for Ethiopian diet. |
| [13-anti-inflammatory-foods.md](./13-anti-inflammatory-foods.md) | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | Anti-inflammatory food ranking, Ethiopian spice table (berbere, turmeric, ginger, garlic — all anti-inflammatory). Nutrient density scoring. Mediterranean diet overlap. |
| [12-smart-snacking.md](./12-smart-snacking.md) | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | Protein+fiber snack formula, snack timing for muscle gain vs fat loss, Ethiopian-specific snack ideas, label reading guide, budget-friendly options |
| [14-hydration-guide.md](./14-hydration-guide.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | Dehydration impact on performance, daily water targets, electrolyte roles, sports drink timing, Ethiopian climate notes |
| [**15-complete-food-database.md**](./15-complete-food-database.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | **210 foods** — all domestic & international foods eaten by Ethiopians. Amharic names, scientific names, alphabetical index, 14 categories |

---

## 🟡 TIER 3 — Contextual Knowledge (Good Reliability + Algorithm Context)
> Provides background that improves the algorithm's recommendations but is not a direct input variable.

| File | Reliability | Usefulness | What's Inside |
|------|-------------|------------|---------------|
| [07-gut-health.md](./07-gut-health.md) | ⭐⭐⭐⭐ | ⭐⭐⭐ | Gut microbiome and body composition, SCFA production, probiotics in Ethiopian foods (injera fermentation), fiber diversity goals |
| [08-sleep-recovery.md](./08-sleep-recovery.md) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | Growth hormone during sleep, cortisol and muscle loss, pre-sleep nutrition strategy, sleep deprivation's impact on fat loss and muscle gain |
| [10-practical-food-tips.md](./10-practical-food-tips.md) | ⭐⭐⭐⭐ | ⭐⭐⭐ | Healthy plate formula, color diversity in meals, cooking techniques that preserve nutrients, food storage times, daily nutrition checklist |

---

## 🟢 TIER 4 — Reference & Education (Use for User-Facing Content)
> Reliable but less directly useful for the algorithm logic. Good for in-app tips, education, and user-facing explanations.

| File | Reliability | Usefulness | What's Inside |
|------|-------------|------------|---------------|
| [11-nutrition-myths.md](./11-nutrition-myths.md) | ⭐⭐⭐⭐⭐ | ⭐⭐ (for algo) / ⭐⭐⭐⭐⭐ (for users) | 10 myths debunked with PubMed citations. Great for in-app tips: "Did you know: fat doesn't make you fat?" |
| [09-books-and-references.md](./09-books-and-references.md) | ⭐⭐⭐⭐⭐ | ⭐⭐ | Complete bibliography: 17 books, 20+ websites, 10 journals, 11 researchers, ISSN position stands |

---

## 📐 Key Numbers for the Algorithm (Quick Access)

```
BMR (male)   = (10 × kg) + (6.25 × cm) − (5 × age) + 5
BMR (female) = (10 × kg) + (6.25 × cm) − (5 × age) − 161
TDEE         = BMR × multiplier

Goal calories:
  fat_loss     = TDEE − 500
  muscle_gain  = TDEE + 300
  maintenance  = TDEE

Protein targets (g/kg body weight):
  fat_loss     = 2.2 – 2.4 g/kg
  muscle_gain  = 1.8 – 2.2 g/kg
  maintenance  = 1.6 – 1.8 g/kg

Leucine threshold (mTOR trigger):
  Young adults = 2.5 – 3.0g per meal
  Older adults = 3.0 – 4.0g per meal
```

→ See [00-algorithm-quick-reference.md](./00-algorithm-quick-reference.md) for the full table.

---

## 📊 Knowledge Base Stats

| Metric | Value |
|--------|-------|
| Total files | 16 (+ README) |
| Food items catalogued | 210 (domestic + international) |
| Peer-reviewed citations | 100+ |
| Tier 1 (Algorithm Core) files | 5 |
| Ethiopian-specific content | Files 05, 10, 12, 13, 14, 15 |
| Primary sources | Harvard, NIH, WHO, USDA, ACSM, ISSN, EPHI, FAO |

---

## ⚠️ Reliability Standards Applied

All content meets:
- **Peer-reviewed or expert-authored** — universities, NIH, credentialed researchers
- **No commercial bias** — no supplement companies or paid sponsors
- **Up-to-date** — 2018–2024 research preferred
- **Directly linked** — every claim has a primary source URL

---

*Last updated: 2026-07-26*
