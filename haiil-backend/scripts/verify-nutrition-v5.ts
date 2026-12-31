// Live verification for nutrition catalogue quality, suitability, budgets,
// suggestion diversity and real database-backed 7-day rotation.
// Usage (from haiil-backend):
//   npx ts-node -P tsconfig.scripts.json scripts/verify-nutrition-v5.ts
// Optional: --json=<path> to write machine-readable results.
import 'dotenv/config';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/prisma.service';
import { loadComposerCatalog } from '../src/modules/nutrition-ai/meal-composer.service';
import {
  composeMealSuggestions,
  type ComposerCatalog,
  type MealPeriod,
  type MealTarget,
} from '../src/modules/nutrition-ai/meal-composer.engine';
import { NutritionAIService } from '../src/modules/nutrition-ai/nutrition-ai.service';

const APPROVED_ACTIVE_MAIN_NAMES = new Set([
  'Misir Wot (Red Lentil Stew)',
  'Doro Wot (Chicken Stew with Berbere & Egg)',
  'Key Wot (Beef Stew with Berbere)',
  'Gomen (Collard Greens with Garlic)',
  'Fasolia (Green Beans & Carrot Stir-Fry)',
  'Kik Alicha (Yellow Split Pea Stew)',
  'Macaroni with Tomato & Onion',
]);

const PERIOD_TARGETS: Record<MealPeriod, MealTarget> = {
  breakfast: { calories: 500, protein: 28, carbs: 60, fat: 18 },
  lunch: { calories: 700, protein: 42, carbs: 80, fat: 24 },
  dinner: { calories: 650, protein: 38, carbs: 70, fat: 22 },
  snack: { calories: 200, protein: 12, carbs: 22, fat: 8 },
};

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function suggestionLine(suggestion: any): string {
  return (
    `${suggestion.name} | ${round(suggestion.nutrition.calories, 1)} kcal / ` +
    `${round(suggestion.nutrition.protein, 1)} g P | ` +
    `cost ${round(suggestion.cost.minEtb ?? 0, 2)}-${round(suggestion.cost.maxEtb ?? 0, 2)} ETB | ` +
    `budget ${suggestion.budget.status} | fit ${suggestion.nutritionalSuitability.status} | ` +
    `nutrition data ${suggestion.nutrition.complete ? 'complete' : 'partial'}`
  );
}

function verifySuggestions(label: string, result: any, options: { strictFit?: boolean } = {}): any[] {
  assert.ok(
    result.suggestions.length >= 1 && result.suggestions.length <= 3,
    `${label}: expected 1-3 suggestions, got ${result.suggestions.length}`,
  );
  const mainIds = result.suggestions.map((item: any) => String(item.main.foodId));
  const mainNames = result.suggestions.map((item: any) => item.main.name);
  assert.equal(new Set(mainIds).size, mainIds.length, `${label}: duplicate main ids`);
  assert.equal(new Set(mainNames).size, mainNames.length, `${label}: duplicate main names`);

  for (const suggestion of result.suggestions) {
    const itemIds = suggestion.items.map((item: any) => String(item.foodId));
    assert.equal(new Set(itemIds).size, itemIds.length, `${label}: duplicate items in suggestion`);
    assert.equal(suggestion.main.menuRole, 'main_prepared', `${label}: main is not main_prepared`);
    assert.ok(
      suggestion.addons.every((item: any) => item.menuRole === 'simple_addon'),
      `${label}: non-addon item used as addon`,
    );
    assert.equal(suggestion.cost.known, true, `${label}: incomplete cost for ${suggestion.name}`);
    assert.equal(suggestion.cost.rangeKind !== 'unknown', true, `${label}: unknown cost kind`);
    assert.ok(
      suggestion.cost.minEtb !== null &&
        suggestion.cost.maxEtb !== null &&
        suggestion.cost.minEtb <= suggestion.cost.maxEtb,
      `${label}: invalid cost range`,
    );
    assert.notEqual(
      suggestion.budget.status,
      'not_evaluated',
      `${label}: numeric budget was not evaluated`,
    );
    assert.notEqual(
      suggestion.budget.status,
      'cost_unknown',
      `${label}: budget could not be evaluated because cost is unknown`,
    );
    assert.equal(suggestion.items[0].role, 'main', `${label}: first item is not main`);
    assert.ok(!/draft/i.test(suggestion.name), `${label}: draft record leaked into suggestion`);
    assert.notEqual(
      suggestion.nutritionalSuitability.status,
      'insufficient_data',
      `${label}: insufficient nutrition data`,
    );
    if (options.strictFit) {
      assert.ok(
        ['good_fit', 'needs_adjustment'].includes(suggestion.nutritionalSuitability.status),
        `${label}: ${suggestion.name} fit is ${suggestion.nutritionalSuitability.status}`,
      );
    }
  }
  return result.suggestions;
}

type WeeklyScenario = {
  label: string;
  tier: 'low' | 'medium' | 'high';
  dailyBudget: number | null;
};

async function runRealWeeklyPlan(
  prisma: PrismaService,
  scenario: WeeklyScenario,
): Promise<any> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `tmp-nutrition-v5-${scenario.tier}-${scenario.dailyBudget ?? 'none'}-${suffix}@example.test`;
  const user = await prisma.app_users.create({
    data: {
      email,
      password_hash: 'verification-only',
      name: 'Nutrition Verification User',
      user_profiles: {
        create: {
          age: 28,
          sex: 'male',
          height_cm: 175,
          weight_kg: 70,
          goal: 'maintenance',
          fitness_level: 5,
          meals_per_day: '3',
          daily_budget: scenario.tier,
          daily_budget_etb: scenario.dailyBudget,
          restrictions: [],
          allergies: [],
          disliked_foods: [],
          prep_limitations: [],
          food_preferences: {},
        },
      },
    },
  });
  try {
    await NutritionAIService.generateWeeklyPlan(prisma, user.user_id, {
      startDate: '2026-12-01',
      regenerate: true,
      seed: 7,
    });
    const plans = await prisma.mealPlan.findMany({
      where: { userId: user.user_id },
      include: { items: true, suggestions: true },
      orderBy: { date: 'asc' },
    });
    assert.equal(plans.length, 7, `${scenario.label}: expected 7 meal plan days`);

    const mainCounts = new Map<string, number>();
    const addonCounts = new Map<string, number>();
    const fitCounts: Record<string, number> = {};
    const days: any[] = [];

    for (const plan of plans) {
      const dayLabel = `${scenario.label} ${plan.date.toISOString().slice(0, 10)}`;
      const expectedStatus = scenario.dailyBudget !== null ? 'within' : 'not_evaluated';
      assert.equal(
        plan.budgetStatus,
        expectedStatus,
        `${dayLabel}: budget status was ${plan.budgetStatus}, expected ${expectedStatus}`,
      );
      assert.ok(
        plan.estimatedCostMinEtb !== null &&
          plan.estimatedCostMaxEtb !== null &&
          plan.estimatedCostMinEtb <= plan.estimatedCostMaxEtb,
        `${dayLabel}: incomplete daily cost`,
      );
      if (scenario.dailyBudget !== null) {
        assert.ok(
          plan.estimatedCostMaxEtb! <= scenario.dailyBudget + 1e-6,
          `${dayLabel}: daily cost ${plan.estimatedCostMaxEtb} exceeds budget ${scenario.dailyBudget}`,
        );
      }
      assert.notEqual(plan.totalCalories, null, `${dayLabel}: missing daily calories`);
      assert.notEqual(plan.totalProtein, null, `${dayLabel}: missing daily protein`);

      const mealTypes = [...new Set(plan.suggestions.map((row: any) => row.mealType))];
      assert.equal(mealTypes.length, 3, `${dayLabel}: expected 3 meal types`);
      const mainNamesToday: string[] = [];

      for (const mealType of mealTypes) {
        const mealSuggestions = plan.suggestions.filter((row: any) => row.mealType === mealType);
        assert.ok(
          mealSuggestions.length >= 1 && mealSuggestions.length <= 3,
          `${dayLabel} ${mealType}: expected 1-3 stored suggestions`,
        );
        const selectedRows = mealSuggestions.filter((row: any) => row.selected);
        assert.equal(selectedRows.length, 1, `${dayLabel} ${mealType}: expected one selected suggestion`);

        const payloads = mealSuggestions.map((row: any) => row.payload);
        const mainIds = payloads.map((payload: any) => String(payload.main.foodId));
        assert.equal(new Set(mainIds).size, mainIds.length, `${dayLabel} ${mealType}: duplicate suggestion mains`);
        for (const suggestion of payloads) {
          assert.equal(suggestion.cost.known, true, `${dayLabel} ${mealType}: suggestion has unknown cost`);
          assert.equal(suggestion.main.menuRole, 'main_prepared', `${dayLabel} ${mealType}: non-main anchor`);
          if (scenario.dailyBudget !== null) {
            assert.notEqual(
              suggestion.budget.status,
              'not_evaluated',
              `${dayLabel} ${mealType}: suggestion budget not evaluated`,
            );
            assert.notEqual(
              suggestion.budget.status,
              'cost_unknown',
              `${dayLabel} ${mealType}: suggestion budget cost unknown`,
            );
            assert.ok(
              suggestion.budget.mealBudgetEtb !== null && suggestion.budget.mealBudgetEtb > 0,
              `${dayLabel} ${mealType}: missing numeric meal budget`,
            );
          } else {
            assert.equal(
              suggestion.budget.status,
              'not_evaluated',
              `${dayLabel} ${mealType}: absent numeric budget must not be evaluated`,
            );
            assert.equal(
              suggestion.budget.mealBudgetEtb,
              null,
              `${dayLabel} ${mealType}: absent numeric budget must stay null`,
            );
          }
          const fit = suggestion.nutritionalSuitability.status;
          fitCounts[fit] = (fitCounts[fit] ?? 0) + 1;
          assert.notEqual(fit, 'insufficient_data', `${dayLabel} ${mealType}: insufficient nutrition data`);
          assert.ok(!/draft/i.test(suggestion.name), `${dayLabel} ${mealType}: draft leaked`);
          assert.equal(suggestion.items[0].role, 'main', `${dayLabel} ${mealType}: first item not main`);
        }

        const selectedPayload = selectedRows[0].payload as any;
        mainNamesToday.push(selectedPayload.main.name);
        for (const item of selectedPayload.items) {
          assert.equal(item.role === 'main' || item.role === 'addon', true, `${dayLabel} ${mealType}: unexpected item role`);
          assert.ok(
            item.cost.known && item.cost.minEtb !== null && item.cost.maxEtb !== null,
            `${dayLabel} ${mealType}: item ${item.name} has incomplete cost`,
          );
        }
      }

      assert.equal(
        new Set(mainNamesToday).size,
        mainNamesToday.length,
        `${dayLabel}: same main repeated within one day`,
      );
      for (const item of plan.items) {
        assert.ok(
          item.priceMinEtb !== null && item.priceMaxEtb !== null,
          `${dayLabel}: persisted item ${item.foodName} has incomplete price`,
        );
        if (item.itemRole === 'main') {
          mainCounts.set(item.foodName, (mainCounts.get(item.foodName) ?? 0) + 1);
        } else if (item.itemRole === 'addon') {
          addonCounts.set(item.foodName, (addonCounts.get(item.foodName) ?? 0) + 1);
        }
      }
      days.push({
        day: days.length + 1,
        date: plan.date.toISOString().slice(0, 10),
        budgetEtb: plan.budgetEtb,
        budgetStatus: plan.budgetStatus,
        costMinEtb: plan.estimatedCostMinEtb,
        costMaxEtb: plan.estimatedCostMaxEtb,
        totalCalories: plan.totalCalories,
        totalProtein: plan.totalProtein,
        nutritionCompleteness: plan.nutritionCompleteness,
        meals: mealTypes.map((mealType) => {
          const selected = plan.suggestions.find((row: any) => row.mealType === mealType && row.selected)!;
          const payload = selected.payload as any;
          return {
            mealType,
            main: payload.main.name,
            addons: payload.addons.map((addon: any) => addon.name),
            kcal: payload.nutrition.calories,
            protein: payload.nutrition.protein,
            costMinEtb: payload.cost.minEtb,
            costMaxEtb: payload.cost.maxEtb,
            budgetStatus: payload.budget.status,
            fit: payload.nutritionalSuitability.status,
            nutritionComplete: payload.nutrition.complete,
          };
        }),
      });
    }

    for (const [name, count] of mainCounts) {
      assert.ok(count <= 2, `${scenario.label}: weekly main cap exceeded for ${name}: ${count}`);
    }
    const maxAddonRepeats = Math.max(0, ...addonCounts.values());
    assert.ok(addonCounts.size >= 10, `${scenario.label}: too few distinct add-ons (${addonCounts.size})`);
    assert.ok(
      maxAddonRepeats <= 3,
      `${scenario.label}: add-on repetition too high (${maxAddonRepeats})`,
    );

    return {
      label: scenario.label,
      tier: scenario.tier,
      dailyBudget: scenario.dailyBudget,
      days,
      distinctMains: mainCounts.size,
      distinctAddons: addonCounts.size,
      maxAddonRepeats,
      suggestionFitCounts: fitCounts,
      mains: [...mainCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      addons: [...addonCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    };
  } finally {
    await prisma.app_users.delete({ where: { user_id: user.user_id } }).catch(() => undefined);
  }
}

async function main() {
  const jsonArg = process.argv.find((arg) => arg.startsWith('--json='));
  const jsonPath = jsonArg?.slice('--json='.length);
  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const { catalog, region } = await loadComposerCatalog(prisma, null);
    console.log(`Region: ${region}; active catalog foods loaded: ${catalog.foods.length}`);
    const summary: any = { region, periods: {}, budgets: {}, examples: {}, weekly: [] };

    // 1. Standard suggestions for every meal period with a numeric 120 ETB cap.
    for (const period of ['breakfast', 'lunch', 'dinner', 'snack'] as MealPeriod[]) {
      const result = composeMealSuggestions(catalog, {
        mealPeriod: period,
        target: PERIOD_TARGETS[period],
        budget: { mealBudgetEtb: 120, tier: 'medium' },
        maxSuggestions: 3,
        maxAddons: 2,
        optimizePortions: true,
      });
      const suggestions = verifySuggestions(`${period} @120 ETB`, result, { strictFit: true });
      console.log(
        `\n=== ${period} @ 120 ETB (eligible mains ${result.meta.eligibleMainCount}, addons ${result.meta.eligibleAddonCount}) ===`,
      );
      for (const suggestion of suggestions) console.log(`- ${suggestionLine(suggestion)}`);
      summary.periods[period] = {
        eligibleMains: result.meta.eligibleMainCount,
        eligibleAddons: result.meta.eligibleAddonCount,
        suggestions: suggestions.map((suggestion: any) => ({
          name: suggestion.name,
          main: suggestion.main.name,
          addons: suggestion.addons.map((addon: any) => addon.name),
          kcal: round(suggestion.nutrition.calories, 1),
          protein: round(suggestion.nutrition.protein, 1),
          costMinEtb: suggestion.cost.minEtb,
          costMaxEtb: suggestion.cost.maxEtb,
          budgetStatus: suggestion.budget.status,
          fit: suggestion.nutritionalSuitability.status,
          nutritionComplete: suggestion.nutrition.complete,
        })),
      };
      const approvedExample = suggestions.find((item: any) =>
        APPROVED_ACTIVE_MAIN_NAMES.has(item.main.name),
      );
      const chosen = approvedExample ?? suggestions[0];
      summary.examples[period] = {
        name: chosen.name,
        main: chosen.main.name,
        approvedListMain: APPROVED_ACTIVE_MAIN_NAMES.has(chosen.main.name),
        addons: chosen.addons.map((addon: any) => addon.name),
        portion: `${chosen.main.portionName} x ${chosen.main.servings}`,
        kcal: round(chosen.nutrition.calories, 1),
        protein: round(chosen.nutrition.protein, 1),
        costMinEtb: chosen.cost.minEtb,
        costMaxEtb: chosen.cost.maxEtb,
        budgetStatus: chosen.budget.status,
        fit: chosen.nutritionalSuitability.status,
      };
    }

    // 2. Low / medium / high numeric ETB budgets.
    const budgetScenarios: Array<{ tier: 'low' | 'medium' | 'high'; budget: number }> = [
      { tier: 'low', budget: 50 },
      { tier: 'medium', budget: 120 },
      { tier: 'high', budget: 250 },
    ];
    for (const scenario of budgetScenarios) {
      const result = composeMealSuggestions(catalog, {
        mealPeriod: 'lunch',
        target: PERIOD_TARGETS.lunch,
        budget: { mealBudgetEtb: scenario.budget, tier: scenario.tier },
        maxSuggestions: 3,
        maxAddons: 2,
        optimizePortions: true,
      });
      const suggestions = verifySuggestions(`lunch ${scenario.tier} ${scenario.budget} ETB`, result, {
        strictFit: true,
      });
      console.log(`\n=== lunch ${scenario.tier} budget ${scenario.budget} ETB ===`);
      for (const suggestion of suggestions) console.log(`- ${suggestionLine(suggestion)}`);
      assert.equal(
        suggestions[0].budget.status,
        'within',
        `${scenario.tier} budget: top suggestion is not within budget`,
      );
      summary.budgets[scenario.tier] = {
        mealBudgetEtb: scenario.budget,
        suggestions: suggestions.map((suggestion: any) => ({
          name: suggestion.name,
          costMinEtb: suggestion.cost.minEtb,
          costMaxEtb: suggestion.cost.maxEtb,
          budgetStatus: suggestion.budget.status,
          fit: suggestion.nutritionalSuitability.status,
        })),
      };
    }

    // 3. Real database-backed 7-day plans at low/medium/high numeric daily
    //    budgets plus a tier-only profile with no numeric cap.
    const weeklyScenarios: WeeklyScenario[] = [
      { label: 'low 150 ETB/day', tier: 'low', dailyBudget: 150 },
      { label: 'medium 300 ETB/day', tier: 'medium', dailyBudget: 300 },
      { label: 'high 600 ETB/day', tier: 'high', dailyBudget: 600 },
      { label: 'medium tier, no numeric budget', tier: 'medium', dailyBudget: null },
    ];
    for (const scenario of weeklyScenarios) {
      const plan = await runRealWeeklyPlan(prisma, scenario);
      console.log(
        `\n=== real 7-day plan: ${plan.label} | mains ${plan.distinctMains}, addons ${plan.distinctAddons}, max addon repeat ${plan.maxAddonRepeats} ===`,
      );
      for (const day of plan.days) {
        console.log(
          `Day ${day.day} cost=${day.costMinEtb}-${day.costMaxEtb} ETB [${day.budgetStatus}] | ` +
            day.meals
              .map(
                (meal: any) =>
                  `${meal.mealType}: ${meal.main}${meal.addons.length ? ' + ' + meal.addons.join(' + ') : ''} [${meal.budgetStatus}/${meal.fit}]`,
              )
              .join(' || '),
        );
      }
      console.log(`Mains: ${plan.mains.map(([name, count]: any) => `${name} x${count}`).join(', ')}`);
      console.log(`Add-ons: ${plan.addons.map(([name, count]: any) => `${name} x${count}`).join(', ')}`);
      console.log(`Suggestion fit counts: ${JSON.stringify(plan.suggestionFitCounts)}`);
      summary.weekly.push(plan);
    }

    console.log('\n=== Real meal examples ===');
    for (const period of ['breakfast', 'lunch', 'dinner', 'snack']) {
      const ex = summary.examples[period];
      console.log(
        `${period}: ${ex.name} — ${ex.main} (${ex.portion}); ${ex.kcal} kcal / ${ex.protein} g P; ` +
          `${ex.costMinEtb}-${ex.costMaxEtb} ETB [${ex.budgetStatus}], ${ex.fit}; ` +
          `approved-27 active main: ${ex.approvedListMain ? 'yes' : 'no'}`,
      );
    }

    if (jsonPath) fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2), 'utf8');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
