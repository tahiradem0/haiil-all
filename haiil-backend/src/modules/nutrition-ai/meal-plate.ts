// Meal "plate" model shared by the nutrition composer, API responses and the
// local Nutrition Lab site.
//
// HAIIL serves a composed meal as ONE plate: the main dish plus its paired
// add-ons (bread, injera, ayib, salad, ...) sit together on the same plate and
// any drink is placed on the same table. A plate has a stable key so one
// generated image can be attached to every plan that serves the same
// combination, and a ready-to-copy GenAI prompt that describes the whole plate
// instead of isolated food items.

import { createHash } from 'node:crypto';

export type PlateRole = 'main' | 'addon' | 'drink' | 'food';

export interface PlateComponentInput {
  foodId: string;
  name: string;
  nameAm?: string | null;
  role?: string | null;
  drinkable?: boolean | null;
  portionName?: string | null;
  servings?: number | null;
}

export interface MealPlateComponent {
  foodId: string;
  name: string;
  nameAm: string | null;
  role: PlateRole;
  portionName: string | null;
  servings: number;
}

export interface MealPlate {
  /** Stable key for this exact plate composition. */
  key: string;
  /** Human title, e.g. "Egg & Spinach Scramble plate with Bread + Milk". */
  title: string;
  /** One-line serving instruction for clients. */
  servingNote: string;
  /** Meal period this plate was composed for (breakfast / lunch / ...). */
  mealPeriod: string | null;
  components: MealPlateComponent[];
  /** Plate image URL when one exists; null means still missing. */
  imageUrl: string | null;
  /** Prompt describing all components together on one plate/table. */
  imagePrompt: string;
}

export interface BuildMealPlateOptions {
  mealPeriod?: string | null;
  imageUrl?: string | null;
}

const ROLE_ORDER: Record<PlateRole, number> = {
  main: 0,
  addon: 1,
  food: 2,
  drink: 3,
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeRole(input: Pick<PlateComponentInput, 'role' | 'drinkable'>): PlateRole {
  const raw = String(input.role || '').trim().toLowerCase();
  if (input.drinkable === true || raw === 'drink' || raw === 'drinkable') return 'drink';
  if (raw === 'main' || raw === 'main_prepared') return 'main';
  if (raw === 'addon' || raw === 'simple_addon') return 'addon';
  return 'food';
}

function shortName(name: string): string {
  const first = String(name || '').split(',')[0].trim();
  return first || String(name || 'Food');
}

function portionLabel(component: MealPlateComponent): string {
  const portion = component.portionName ? String(component.portionName).trim() : '';
  const servings = component.servings;
  const qty = Number.isFinite(servings) && servings > 0 ? `${round2(servings)}×` : '';
  if (portion && qty) return `${portion}, ${qty} serving`;
  return portion || `${qty} serving`;
}

/**
 * Deterministic key for a plate composition. Item order, quantity and role
 * all matter, so the same dish served in a different portion is a new plate.
 */
export function buildMealPlateKey(
  components: Array<Pick<PlateComponentInput, 'foodId' | 'role' | 'drinkable' | 'servings'>>,
): string {
  const parts = components
    .map((component) => {
      const role = normalizeRole(component);
      const rawServings = Number(component.servings);
      const servings = Number.isFinite(rawServings) && rawServings > 0 ? round2(rawServings) : 1;
      return {
        role,
        text: `${role}:${String(component.foodId)}:${servings}`,
      };
    })
    .sort(
      (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.text.localeCompare(b.text),
    )
    .map((part) => part.text);
  const digest = createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 12);
  return `plate_${digest}`;
}

/**
 * True when a stored plate still describes the given plan items. Item roles,
 * food ids and servings must all match, so a swapped or edited meal can never
 * serve a stale plate image or prompt.
 */
export function mealPlateMatchesItems(
  plate: Pick<MealPlate, 'key'> | null | undefined,
  items: Array<Pick<PlateComponentInput, 'foodId' | 'role' | 'drinkable' | 'servings'>>,
): boolean {
  if (!plate || !plate.key) return false;
  return plate.key === buildMealPlateKey(items);
}

/**
 * Builds a plate descriptor for one composed meal. The prompt always asks for
 * every component of the meal together: main + add-ons on the same plate and
 * drinks in a glass on the same table.
 */
export function buildMealPlate(
  inputs: PlateComponentInput[],
  options: BuildMealPlateOptions = {},
): MealPlate {
  const components: MealPlateComponent[] = inputs
    .filter((input) => Boolean(input && input.foodId))
    .map((input) => {
      const rawServings = Number(input.servings);
      return {
        foodId: String(input.foodId),
        name: String(input.name || 'Food'),
        nameAm: input.nameAm || null,
        role: normalizeRole(input),
        portionName: input.portionName || null,
        servings: Number.isFinite(rawServings) && rawServings > 0 ? round2(rawServings) : 1,
      };
    })
    .sort(
      (a, b) =>
        ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
        a.name.localeCompare(b.name) ||
        a.foodId.localeCompare(b.foodId),
    );

  if (!components.length) {
    return {
      key: buildMealPlateKey([]),
      title: 'Empty plate',
      servingNote: 'No foods on this plate.',
      mealPeriod: options.mealPeriod || null,
      components,
      imageUrl: options.imageUrl ?? null,
      imagePrompt: 'No foods recorded for this plate.',
    };
  }

  const main = components.find((component) => component.role === 'main') || components[0];
  const foods = components.filter((component) => component.role !== 'drink' && component !== main);
  const addons = components.filter(
    (component) => component.role === 'addon' || component.role === 'food',
  );
  const drinks = components.filter(
    (component) => component.role === 'drink' && component !== main,
  );

  const mainIsDrink = main.role === 'drink';
  const shortRest = [...addons.map((item) => shortName(item.name)), ...drinks.map((item) => shortName(item.name))];
  const title = mainIsDrink
    ? shortRest.length
      ? `${shortName(main.name)} (glass) with ${shortRest.join(' + ')}`
      : `${shortName(main.name)} (glass)`
    : shortRest.length
      ? `${shortName(main.name)} plate with ${shortRest.join(' + ')}`
      : `${shortName(main.name)} plate`;

  const noteParts: string[] = [
    mainIsDrink
      ? `${main.name} (${portionLabel(main)}) in a glass on the table`
      : `${main.name} (${portionLabel(main)})`,
  ];
  if (addons.length) {
    noteParts.push(
      ...addons.map((item) => `${item.name} (${portionLabel(item)}) on the same plate`),
    );
  }
  if (drinks.length) {
    noteParts.push(
      ...drinks.map((item) => `${item.name} (${portionLabel(item)}) in a glass on the same table`),
    );
  }
  const servingNote = `${mainIsDrink && addons.length === 0 ? 'One serving' : 'One plate'}: ${noteParts.join('; ')}.`;

  const mainPart = mainIsDrink
    ? `${main.name} (${portionLabel(main)}) in a glass on the table`
    : `${main.name} (${portionLabel(main)}) as the centerpiece of one ceramic plate`;
  const addonPart = foods.length
    ? ` Serve ${foods
        .map((item) => `${item.name} (${portionLabel(item)})`)
        .join(', ')} together on that same plate beside the main dish.`
    : '';
  const drinkPart = drinks.length
    ? ` Place ${drinks
        .map((item) => `${item.name} (${portionLabel(item)})`)
        .join(', ')} in a glass on the same table next to the plate.`
    : '';
  const imagePrompt =
    `Professional food photography of ONE complete meal served as a single plate: ${mainPart}.` +
    `${addonPart}${drinkPart} All components of this meal must appear together in one frame ` +
    `as one plated serving — do not show components as separate images. ` +
    `Ethiopian cuisine where applicable, warm natural side light, 45-degree angle, rustic wooden table, ` +
    `simple ceramic plate, appetizing, realistic, high detail, no text, no watermark, no people.`;

  return {
    key: buildMealPlateKey(components),
    title,
    servingNote,
    mealPeriod: options.mealPeriod || null,
    components,
    imageUrl: options.imageUrl ?? null,
    imagePrompt,
  };
}
