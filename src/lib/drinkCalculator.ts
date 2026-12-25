export interface DrinkCalculatorInput {
  players: number;
  durationMinutes: number;
  ozPerSip: number;
}

export interface DrinkCalculatorResult {
  totalOz: number;
  cans12oz: number;
  cases24: number;
}

function finitePositive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function calculateDrinks(input: DrinkCalculatorInput): DrinkCalculatorResult {
  const players = finitePositive(input.players, 0);
  const durationMinutes = finitePositive(input.durationMinutes, 0);
  const ozPerSip = finitePositive(input.ozPerSip, 0);
  const totalOz = players * durationMinutes * ozPerSip;
  const cans12oz = totalOz / 12;
  const cases24 = cans12oz / 24;
  return { totalOz, cans12oz, cases24 };
}

export function formatDrinkNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}
