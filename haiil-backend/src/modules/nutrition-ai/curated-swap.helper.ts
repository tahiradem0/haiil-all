// Pure, deterministic twin-swap helpers for the curated 20-food catalog.
//
// Both `getSwapAlternatives` and `swapMeal` share this logic so a returned
// candidate is guaranteed to:
//  - pass allergy / fasting / budget / dislike rules for the chosen day
//  - keep the meal's base <-> accompaniment twin structure valid
//  - avoid every food already used elsewhere on the same Addis day
//  - have macros re-computed from curated data (never from the client)

import {
  ResolvedCuratedFood,
  canPair,
  servingMacros,
} from './curated-catalog';
import {
  isCuratedFoodAllowed,
  quantityBounds,
  servingTotals,
} from './curated-planner.service';

export interface SwapOldItem {
  foodId?: string;
  foodName?: string;
  mealPeriod: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface SwapCandidateContext {
  catalog: ResolvedCuratedFood[];
  /** Curated match for the item being replaced (if any). */
  currentFood: ResolvedCuratedFood | null;
  oldItem: SwapOldItem;
  /** Curated foods in the same meal, excluding the item being replaced. */
  companions: ResolvedCuratedFood[];
  /** All foods already used elsewhere on the same day. */
  usedSlugs?: string[];
  usedFoodIds?: string[];
  usedNames?: string[];
  profile: any;
  date: Date;
  likedIds?: Set<string>;
  limit?: number;
}

export interface SwapAlternative {
  food_id: string;
  foodId: string;
  slug: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  category: string;
  kind: string;
  isBase: boolean;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  quantity: number;
  portionName: string;
  portionNameAm: string;
  price: number;
  budget_tier: string;
  vehicleType: string;
  liked: boolean | null;
  emoji: string;
  imageUrl: string | null;
  servedWith: string[];
}

export interface ValidatedSwapCandidate {
  ok: boolean;
  reason?: string;
  food?: ResolvedCuratedFood;
  quantity?: number;
  totals?: { calories: number; protein: number; carbs: number; fat: number };
  alternative?: SwapAlternative;
}

export function normalizeText(value: any): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripParenthetical(value: any): string {
  return normalizeText(String(value || '').replace(/\([^)]*\)/g, ' '));
}

const BASE_NAME_HINTS = ['injera', 'dabo', 'kinche', 'potato', 'bread', 'እንጀራ', 'ዳቦ', 'ቂንጬ', 'ድንች'];

export function guessBaseFromName(name: any): boolean {
  const raw = String(name || '').toLowerCase();
  if (!raw) return false;
  return BASE_NAME_HINTS.some((hint) => raw.includes(hint));
}

/**
 * Resolves a curated food from a DB foodId / slug / name / alias. Matching is
 * intentionally forgiving about parentheses so old DB names and client labels
 * collapse onto the curated entry.
 */
export function findCuratedFood(
  catalog: ResolvedCuratedFood[],
  ref: any,
): ResolvedCuratedFood | null {
  if (ref === null || ref === undefined || ref === '') return null;
  const raw = String(ref).trim();
  if (!raw) return null;
  const rawLower = raw.toLowerCase();
  const rawNorm = normalizeText(raw);
  const rawStripped = stripParenthetical(raw);

  // 1. Exact id / slug match.
  for (const food of catalog) {
    if (
      String(food.dbFoodId).toLowerCase() === rawLower ||
      food.slug.toLowerCase() === rawLower
    ) {
      return food;
    }
  }

  // 2. Exact normalized name / Amharic / alias match.
  for (const food of catalog) {
    const labels = [food.name, food.nameAm, ...food.dbAliases];
    for (const label of labels) {
      if (normalizeText(label) === rawNorm) return food;
    }
  }

  // 3. Parenthetical-insensitive match (e.g. "Misir Wot" vs "Misir Wot (Red Lentil Stew)").
  if (rawStripped) {
    for (const food of catalog) {
      const labels = [food.name, ...food.dbAliases];
      for (const label of labels) {
        const stripped = stripParenthetical(label);
        if (stripped && (stripped === rawStripped || stripped.includes(rawStripped))) {
          return food;
        }
      }
    }
  }
  return null;
}

export function curatedRoleAllowed(food: ResolvedCuratedFood, mealPeriod: string): boolean {
  const period = String(mealPeriod || '').toLowerCase();
  if (period.includes('breakfast')) return food.mealRoles.includes('breakfast');
  if (period.includes('snack') || period.includes('supper')) return food.mealRoles.includes('snack');
  if (period.includes('lunch')) return food.mealRoles.includes('lunch');
  if (period.includes('dinner')) return food.mealRoles.includes('dinner');
  return food.mealRoles.includes('lunch') || food.mealRoles.includes('dinner');
}

export function calibrateSwapQuantity(food: ResolvedCuratedFood, targetCalories: number): number {
  const servingCals = servingMacros(food).calories;
  const [min, max] = quantityBounds(food);
  if (!Number.isFinite(targetCalories) || targetCalories <= 0 || servingCals <= 0) {
    return Number(Math.min(max, Math.max(min, 1)).toFixed(2));
  }
  const raw = targetCalories / servingCals;
  // Nearest 0.05 keeps portions human-friendly and deterministic.
  const rounded = Math.round(raw * 20) / 20;
  return Math.min(max, Math.max(min, rounded));
}

function trimQuantity(q: number): string {
  return Number.isInteger(q) ? String(q) : String(Math.round(q * 100) / 100);
}

export function swapPortionName(food: ResolvedCuratedFood, quantity: number): string {
  const q = Number(quantity) || 1;
  return q === 1 ? food.serving.name : `${trimQuantity(q)} × ${food.serving.name}`;
}

export function swapPortionNameAm(food: ResolvedCuratedFood, quantity: number): string {
  const q = Number(quantity) || 1;
  return q === 1 ? food.serving.nameAm : `${trimQuantity(q)} × ${food.serving.nameAm}`;
}

function evaluateMealStructure(
  candidate: ResolvedCuratedFood,
  companions: ResolvedCuratedFood[],
  hadBase: boolean,
): { ok: boolean; reason?: string } {
  const result = [...companions, candidate];
  const bases = result.filter((f) => f.isBase);
  const nonBases = result.filter((f) => !f.isBase);

  if (bases.length > 1) {
    return { ok: false, reason: 'That would put two base foods in the same meal.' };
  }
  if (hadBase && bases.length === 0) {
    return { ok: false, reason: 'This meal needs a base (Injera, Dabo, Kinche or Potato).' };
  }
  if (bases.length === 1) {
    if (nonBases.length === 0) {
      return { ok: false, reason: 'A base food cannot be served alone.' };
    }
    for (const base of bases) {
      for (const side of nonBases) {
        if (!canPair(base, side)) {
          return {
            ok: false,
            reason: `${side.name} does not pair with ${base.name}.`,
          };
        }
      }
    }
    return { ok: true };
  }

  // No base in the resulting meal (e.g. fruit/snack meal): all curated
  // companions must still be twin-compatible with the candidate.
  if (nonBases.length >= 2) {
    for (const side of nonBases) {
      if (side.slug === candidate.slug) continue;
      if (!canPair(candidate, side)) {
        return {
          ok: false,
          reason: `${candidate.name} does not pair with ${side.name}.`,
        };
      }
    }
  }
  return { ok: true };
}

function validateCandidate(
  ctx: SwapCandidateContext,
  candidate: ResolvedCuratedFood,
  enforceDuplicates: boolean,
): ValidatedSwapCandidate {
  if (ctx.currentFood && ctx.currentFood.slug === candidate.slug) {
    return { ok: false, reason: 'That is already the current food.' };
  }
  if (!curatedRoleAllowed(candidate, ctx.oldItem.mealPeriod)) {
    return { ok: false, reason: `${candidate.name} is not suitable for this meal.` };
  }
  if (!isCuratedFoodAllowed(candidate, ctx.profile, ctx.date)) {
    return {
      ok: false,
      reason: `${candidate.name} is excluded by your allergies, fasting, budget or dislike settings.`,
    };
  }

  const companionSlugs = new Set(ctx.companions.map((f) => f.slug));
  if (companionSlugs.has(candidate.slug)) {
    return { ok: false, reason: `${candidate.name} is already in this meal.` };
  }

  if (enforceDuplicates) {
    const usedSlugs = new Set(ctx.usedSlugs || []);
    const usedIds = new Set((ctx.usedFoodIds || []).map(String));
    const usedNames = new Set((ctx.usedNames || []).map(normalizeText));
    if (
      usedSlugs.has(candidate.slug) ||
      usedIds.has(String(candidate.dbFoodId)) ||
      usedNames.has(normalizeText(candidate.name))
    ) {
      return { ok: false, reason: `${candidate.name} is already used today.` };
    }
  }

  const hadBase =
    Boolean(ctx.currentFood?.isBase) ||
    ctx.companions.some((f) => f.isBase) ||
    guessBaseFromName(ctx.oldItem.foodName);
  const structure = evaluateMealStructure(candidate, ctx.companions, hadBase);
  if (!structure.ok) return { ok: false, reason: structure.reason };

  const targetCalories = Number(ctx.oldItem.calories || 0) > 0
    ? Number(ctx.oldItem.calories)
    : servingMacros(candidate).calories;
  const quantity = calibrateSwapQuantity(candidate, targetCalories);
  const rawTotals = servingTotals(candidate, quantity);
  const totals = {
    calories: Math.round(rawTotals.calories),
    protein: Math.round(rawTotals.protein * 10) / 10,
    carbs: Math.round(rawTotals.carbs * 10) / 10,
    fat: Math.round(rawTotals.fat * 10) / 10,
  };
  const liked = ctx.likedIds?.has(candidate.slug) ||
    ctx.likedIds?.has(candidate.dbFoodId)
    ? true
    : null;

  const alternative: SwapAlternative = {
    food_id: candidate.dbFoodId,
    foodId: candidate.dbFoodId,
    slug: candidate.slug,
    name: candidate.name,
    nameAm: candidate.nameAm,
    description: candidate.description,
    descriptionAm: candidate.descriptionAm,
    category: candidate.category,
    kind: candidate.kind,
    isBase: candidate.isBase,
    calories: totals.calories,
    protein: totals.protein,
    carbs: totals.carbs,
    fat: totals.fat,
    quantity,
    portionName: swapPortionName(candidate, quantity),
    portionNameAm: swapPortionNameAm(candidate, quantity),
    price: Math.round(candidate.priceEtb * quantity),
    budget_tier: candidate.budgetTier,
    vehicleType: candidate.vehicleType,
    liked,
    emoji: candidate.emoji,
    imageUrl: candidate.imageUrl,
    servedWith: ctx.companions.map((f) => f.name),
  };

  return { ok: true, food: candidate, quantity, totals, alternative };
}

function candidateScore(dto: SwapAlternative, ctx: SwapCandidateContext): number {
  const oldCal = Number(ctx.oldItem.calories || 0);
  const oldPro = Number(ctx.oldItem.protein || 0);
  const oldCarb = Number(ctx.oldItem.carbs || 0);
  const oldFat = Number(ctx.oldItem.fat || 0);
  const calErr = oldCal > 0 ? Math.abs(dto.calories - oldCal) / oldCal : 0;
  const proErr = oldPro > 0 ? Math.abs(dto.protein - oldPro) / Math.max(oldPro, 5) : 0;
  const carbErr = oldCarb > 0 ? Math.abs(dto.carbs - oldCarb) / Math.max(oldCarb, 10) : 0;
  const fatErr = oldFat > 0 ? Math.abs(dto.fat - oldFat) / Math.max(oldFat, 3) : 0;
  let score = calErr + 0.35 * proErr + 0.15 * carbErr + 0.15 * fatErr;
  if (dto.liked) score -= 0.05;
  return score;
}

export function listSwapAlternatives(ctx: SwapCandidateContext): SwapAlternative[] {
  const limit = Math.max(1, ctx.limit ?? 12);
  const scored: Array<{ alternative: SwapAlternative; score: number }> = [];
  for (const candidate of ctx.catalog) {
    const validated = validateCandidate(ctx, candidate, true);
    if (!validated.ok || !validated.alternative) continue;
    scored.push({
      alternative: validated.alternative,
      score: candidateScore(validated.alternative, ctx),
    });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.alternative.slug.localeCompare(b.alternative.slug),
  );
  return scored.slice(0, limit).map((entry) => entry.alternative);
}

/** Validates one explicit swap request (server-authoritative, no fallbacks). */
export function validateRequestedSwap(
  ctx: SwapCandidateContext,
  requestedRef: any,
): ValidatedSwapCandidate {
  const candidate = findCuratedFood(ctx.catalog, requestedRef);
  if (!candidate) {
    return {
      ok: false,
      reason: 'Selected food is not part of the curated meal catalog.',
    };
  }
  return validateCandidate(ctx, candidate, true);
}
