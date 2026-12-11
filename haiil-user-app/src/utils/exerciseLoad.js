// Parses the load text that the workout plan gives for an exercise.
// Supported shapes: "20 kg", "20 kg (each hand)", "Bodyweight",
// "Bodyweight + 10 kg", "20 kg + 10 kg".
export function parseLoad(weightText) {
  const raw = String(weightText || '').trim();
  const lower = raw.toLowerCase();
  const bodyweight = lower.includes('bodyweight');
  const eachHand = lower.includes('each hand');
  const numbers = [...lower.matchAll(/(\d+(?:\.\d+)?)\s*kg/g)].map(m => parseFloat(m[1]));

  const baseKg = bodyweight ? 0 : (numbers[0] || 0);
  const externalKg = bodyweight ? (numbers[0] || 0) : (numbers.length > 1 ? numbers[1] : 0);
  const handFactor = eachHand ? 2 : 1;

  return {
    raw,
    bodyweight,
    eachHand,
    parsed: bodyweight || numbers.length > 0,
    baseKg,
    externalKg,
    // Total load moved in one rep, or 0 when the load is the body only.
    totalKg: Number((((baseKg + externalKg) * handFactor)).toFixed(1)),
  };
}

// Returns a new load text after adding deltaKg. Keeps the format of the plan.
export function adjustLoad(weightText, deltaKg) {
  const load = parseLoad(weightText);
  if (!load.parsed) return weightText;

  const nextKg = Math.max(0, Number((load.baseKg + load.externalKg + deltaKg).toFixed(1)));

  if (load.bodyweight) {
    return nextKg > 0 ? `Bodyweight + ${nextKg} kg` : 'Bodyweight';
  }
  const suffix = load.eachHand ? ' (each hand)' : '';
  return `${nextKg} kg${suffix}`;
}
