import { EXERCISE_GIF_IDS, exerciseGifUrlForName } from './exercise-gif-map';

describe('exercise gif map', () => {
  it('resolves known exercises to an ExerciseDB image URL', () => {
    expect(exerciseGifUrlForName('Barbell Bench Press')).toBe('https://v2.exercisedb.io/image/0025');
    expect(exerciseGifUrlForName('Cable Chest Fly')).toBe('https://v2.exercisedb.io/image/0227');
    expect(exerciseGifUrlForName('Hip Thrust')).toBe('https://v2.exercisedb.io/image/3236');
  });

  it('returns null for unknown or empty names', () => {
    expect(exerciseGifUrlForName('Not A Real Exercise')).toBeNull();
    expect(exerciseGifUrlForName('')).toBeNull();
    expect(exerciseGifUrlForName(undefined)).toBeNull();
  });

  it('only stores valid ExerciseDB ids', () => {
    for (const [name, id] of Object.entries(EXERCISE_GIF_IDS)) {
      expect(name.trim().length).toBeGreaterThan(0);
      expect(id).toMatch(/^[0-9]{4}$/);
    }
  });
});
