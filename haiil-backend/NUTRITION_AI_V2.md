# Nutrition AI V2 — hybrid architecture

The nutrition engine is a three-stage pipeline. Deterministic code always owns
the numbers; the LLM only chooses combinations of already-approved foods.

```
Stage 1  targets + hard filtering      CalculatorService, FoodFilterService
Stage 2  meal composition (optional)   DeepSeekNutritionService
Stage 3  portion calibration/fallback  MealGeneratorService
```

## 1. Database alignment

`foods` gained `name_am`, `description_am`, `price_per_portion_etb`,
`budget_tier`, `spice_level`, `vehicle_type`. `food_portions` gained
`portion_name_am`. `user_profiles` gained `food_preferences`.

All catalog reads use `to_jsonb(...)` fallbacks, so an old database degrades to
safe defaults instead of throwing `column does not exist`.

Apply the idempotent migration and backfill against the same database as
`DATABASE_URL` in `haiil-backend/.env`:

```bash
cd haiil-backend
node scripts/migrate-nutrition-metadata.mjs
# schema only (no data backfill):
node scripts/migrate-nutrition-metadata.mjs --schema-only
npx prisma generate
```

The backfill reuses real Amharic names already stored in `MealPlanItem`, fills
the rest from a curated keyword dictionary, and derives ETB prices, budget
tiers, spice levels and serving vehicles from the catalog. It is safe to rerun.

## 2. What changed in the engine

- `calculator.service.ts`: 2–6 meals now have explicit splits; other counts are
  clamped, never silently mapped to the 5-meal split. Goal scores are
  normalised from mixed 0–1 / 0–100 source values to a single 0–100 scale.
- `food-filter.service.ts`: goal scoring uses the normalised values, and soft
  swap signals (`preferredFoodIds`, `avoidFoodIds`) influence the score.
- `meal-generator.service.ts`: multi-macro gap calibration replaces the
  protein-first/carb-only scaling, protein overshoot is corrected explicitly,
  low-protein staples are guaranteed in the candidate pool, and an optional
  deterministic `variationSeed` makes "Regenerate" produce a different plan.
- `nutrition-swap.service.ts`: uses the same hard filters and scorer as plan
  generation, adds optional AI ranking, and records swap-outs/swap-ins as soft
  preferences for cold-start personalisation.
- `nutrition.service.ts`: `GET /nutrition/suggestions/:userId` now serves the
  real generated plan instead of two hard-coded meals.
- All previously silent `.catch(() => [])` blocks now log structured errors.

## 3. DeepSeek integration (optional)

Set in the backend environment (never commit the value):

| Variable | Default | Purpose |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | unset | Enables Stage 2. Without it the engine is fully deterministic. |
| `DEEPSEEK_API_URL` | `https://api.deepseek.com/chat/completions` | Endpoint. |
| `DEEPSEEK_MODEL` | `deepseek-chat` | Model name. |
| `DEEPSEEK_TIMEOUT_MS` | `25000` | Hard timeout; swap ranking is capped at 9 s. |

Stage 2 sends only a shortlist of up to 45 eligible foods with compact fields
(`id`, `name`, `name_am`, `kcal`, `protein`, `carbs`, `fat`, `price_etb`,
`vehicle_type`, `score`). The prompt forbids inventing foods or nutrition
numbers and requires 1–4 items per meal with a short natural-language reason.

Every returned `foodId` is validated against the eligible set for that day and
meal; portions are clamped to realistic maximums; repeated main dishes are
rejected. Invalid, missing or hallucinated meals fall back to the deterministic
assembler, so a failed LLM call cannot fail plan generation.

## 4. Endpoints

- `POST /nutrition/generate` — accepts `regenerate: true` to add seed-based variety.
- `GET /nutrition/plan` — serves persisted plans; auto-generates when missing.
- `GET /nutrition/swap-alternatives` — filtered, scored, optionally AI-ranked.
- `GET /nutrition/suggestions/:userId` — now backed by the real engine.
- `POST /nutrition/feedback` — explicit like/dislike/neutral.

## 5. Tests

```bash
cd haiil-backend
npm test -- --runInBand src/modules/nutrition-ai
```

Covers meal splits, goal-score normalisation, swap-preference scoring,
hallucinated-food rejection, portion clamping, variation seeds and the
no-key DeepSeek fallback.
