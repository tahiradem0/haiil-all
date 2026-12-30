# HAIIL Food Suggestions (local preview site)

A small local website that shows **5 meal suggestions generated from the live
nutrition database**. Each suggestion combines one cooked prepared food (a
stored recipe with weighed final cooked weight) with one or two raw add-on
ingredients.

## Run it

From `haiil-backend`:

```powershell
# 1. One-time (or whenever you want to reset the sample catalog): seed foods
npm run nutrition:seed:suggestions

# 2. Calculate stored recipe per-100 g values, per-serving summary, cost,
#    allergens and verified tags
npm run nutrition:calculate -- --region="Addis Ababa" --write

# 3. Start the local website
npm run nutrition:site
```

Open **http://localhost:4310**.

Change the port with `SITE_PORT=4400 npm run nutrition:site` (the site ignores
the backend `PORT` from `.env` so they do not collide).

## What is seeded

93 ingredients spanning vegetables, fruits, grains, starchy roots, legumes,
nuts/seeds, animal proteins, dairy, fats and herbs/spices (per 100 g, sourced
values, portions in grams, Addis Ababa per-kg prices, allergens and verified
tags), plus 20 cooked prepared foods with recipes, weighed final cooked
weights, English and Amharic steps, and serving portions:

- Spiced Rice with Onion & Carrot
- Macaroni with Tomato & Onion
- Ethiopian dishes: Misir Wot, Kik Alicha, Gomen, Atkilt Wot, Fasolia, Doro
  Wot, Key Wot, Asa Wot and Chickpea & Spinach Wat
- Modern/other dishes: oat, teff and millet porridges, egg & spinach scramble,
  lentil & pumpkin stew, moringa & vegetable soup, brown rice & kidney bean
  bowl, barley & chickpea pilaf, and pan-seared Nile perch with lemon & garlic

Ready-to-add ingredients (fruit, nuts, seeds, dairy, avocado, boiled egg,
roasted beef) are tagged `suggestion_addon` and used by the algorithm.

## How the 5 suggestions are chosen

1. Active `prepared_food` rows with recipes are cooked bases.
2. Active ingredients tagged `suggestion_addon` are ready-to-add extras.
3. Every 1-add-on and 2-add-on combination is composed in memory from the
   already-calculated base serving and the add-on's default edible portion;
   nutrients, cost, allergens, verified/colour tags and sources follow the
   same rules as the recipe engine, without building thousands of synthetic
   recipes.
4. Candidates are ranked by protein density (g protein per 100 kcal) and
   picked greedily with variety rules: the first pass uses distinct bases,
   distinct add-ons, at most 2 add-ons from any food group, and never pairs
   two add-ons from the same category; later passes relax only the caps needed
   to fill the requested limit.

Generated dishes are **not saved** to the database (they are unapproved
preview dishes). The site reads the live DB on every generation request.

## Honest data note

- Most values come from the embedded USDA FoodData Central reference subset.
- Ethiopian-specific items (teff, anchote, moringa, niger/safflower seeds and
  oil, Nile perch, ayib, berbere, black cumin and other `efct` items) are
  labelled `Ethiopian Food Composition Table` with a
  `verify before production` reference.
- Recipe final cooked weights and Addis Ababa market prices are labelled
  `HAIIL sample ...` in the database and must be replaced with real kitchen
  measurements / verified price surveys before production.
- If a value is unknown it stays `NULL` in the database and shows as `—` on
  the site. Nothing is filled with invented defaults.
