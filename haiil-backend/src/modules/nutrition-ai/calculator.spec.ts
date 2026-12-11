import { CalculatorService } from './calculator.service';

describe('CalculatorService meal splits', () => {
  const macros = { protein: 150, carbs: 300, fat: 70 };

  it.each([
    [2, 2],
    [3, 3],
    [4, 4],
    [5, 5],
    [6, 6],
  ])('supports %i meals', (input, expected) => {
    const splits = CalculatorService.calculateMealSplits(2400, macros, String(input));
    expect(splits).toHaveLength(expected);
    expect(splits.reduce((sum, s) => sum + s.calories, 0)).toBeGreaterThanOrEqual(2398);
    expect(splits.reduce((sum, s) => sum + s.calories, 0)).toBeLessThanOrEqual(2402);
  });

  it('clamps out-of-range meal counts instead of silently using the 5-meal split', () => {
    expect(CalculatorService.calculateMealSplits(2400, macros, '1')).toHaveLength(2);
    expect(CalculatorService.calculateMealSplits(2400, macros, '10')).toHaveLength(6);
    expect(CalculatorService.calculateMealSplits(2400, macros, 'not-a-number')).toHaveLength(3);
  });

  it('uses explicit percentages for two and six meals', () => {
    const two = CalculatorService.calculateMealSplits(2000, macros, '2');
    expect(two.map((s) => s.mealType)).toEqual(['breakfast', 'dinner']);
    expect(two[0].calories).toBe(800);
    expect(two[1].calories).toBe(1200);

    const six = CalculatorService.calculateMealSplits(2000, macros, '6');
    expect(six.map((s) => s.mealType)).toEqual([
      'breakfast', 'snack_1', 'lunch', 'snack_2', 'dinner', 'supper',
    ]);
    expect(six.reduce((sum, s) => sum + s.calories, 0)).toBe(2000);
  });
});

describe('CalculatorService.normalizeGoalScore', () => {
  it('converts 0-1 scores to 0-100', () => {
    expect(CalculatorService.normalizeGoalScore(0.42)).toBe(42);
    expect(CalculatorService.normalizeGoalScore(1)).toBe(100);
  });

  it('keeps 0-100 scores and clamps out-of-range values', () => {
    expect(CalculatorService.normalizeGoalScore(73)).toBe(73);
    expect(CalculatorService.normalizeGoalScore(250)).toBe(100);
    expect(CalculatorService.normalizeGoalScore(-5)).toBe(0);
  });

  it('falls back to a neutral score for missing/invalid values', () => {
    expect(CalculatorService.normalizeGoalScore(null)).toBe(50);
    expect(CalculatorService.normalizeGoalScore(undefined)).toBe(50);
    expect(CalculatorService.normalizeGoalScore('nope')).toBe(50);
  });
});
