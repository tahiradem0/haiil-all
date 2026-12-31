import {
  buildMealPlate,
  buildMealPlateKey,
  mealPlateMatchesItems,
} from './meal-plate';

const items = [
  { foodId: 'main-1', name: 'Egg & Spinach Scramble', role: 'main', servings: 1, portionName: '1 serving' },
  { foodId: 'addon-1', name: 'Bread', role: 'addon', servings: 1, portionName: '2 slices' },
  { foodId: 'addon-2', name: 'Milk, whole', role: 'simple_addon', servings: 1, portionName: '1 glass' },
];

describe('meal plate model', () => {
  it('builds one plate with a title, serving note and single-frame prompt', () => {
    const plate = buildMealPlate(items, { mealPeriod: 'breakfast' });
    expect(plate.key).toMatch(/^plate_[0-9a-f]{12}$/);
    expect(plate.title).toBe('Egg & Spinach Scramble plate with Bread + Milk');
    expect(plate.servingNote).toContain('One plate:');
    expect(plate.imagePrompt).toContain('one plated serving');
    expect(plate.imagePrompt).toContain('do not show components as separate images');
    expect(plate.components.map((component) => component.role)).toEqual(['main', 'addon', 'addon']);
  });

  it('keeps the plate key stable across item order and role aliases', () => {
    const reordered = [items[2], items[0], items[1]];
    expect(buildMealPlateKey(reordered)).toBe(buildMealPlateKey(items));
    expect(buildMealPlateKey([{ ...items[0], servings: 1.5 }, items[1], items[2]])).not.toBe(
      buildMealPlateKey(items),
    );
  });

  it('detects a stale stored plate after a swap', () => {
    const plate = buildMealPlate(items);
    expect(mealPlateMatchesItems(plate, items)).toBe(true);
    const swapped = [{ foodId: 'addon-9', name: 'Injera', role: 'addon', servings: 1 }, items[0], items[2]];
    expect(mealPlateMatchesItems(plate, swapped)).toBe(false);
    expect(mealPlateMatchesItems(null, items)).toBe(false);
  });

  it('describes a drink-only snack as a glass, not a plate', () => {
    const plate = buildMealPlate(
      [{ foodId: 'drink-1', name: 'Mango Juice', role: 'main', drinkable: true, servings: 1 }],
      { mealPeriod: 'snack' },
    );
    expect(plate.title).toBe('Mango Juice (glass)');
    expect(plate.servingNote).toBe('One serving: Mango Juice (1× serving) in a glass on the table.');
  });
});
