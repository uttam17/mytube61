import { describe, expect, it } from 'vitest';
import { calculateDrinks } from '@/lib/drinkCalculator';

describe('drink calculator math', () => {
  it('computes total ounces, 12oz cans, and 24-can cases', () => {
    const result = calculateDrinks({ players: 8, durationMinutes: 61, ozPerSip: 1 });
    expect(result.totalOz).toBe(488);
    expect(result.cans12oz).toBeCloseTo(40.666, 2);
    expect(result.cases24).toBeCloseTo(1.694, 2);
  });

  it('supports the standard 60-minute and century club variants', () => {
    expect(calculateDrinks({ players: 4, durationMinutes: 60, ozPerSip: 1.5 }).totalOz).toBe(360);
    expect(calculateDrinks({ players: 2, durationMinutes: 100, ozPerSip: 0.5 }).totalOz).toBe(100);
  });

  it('treats invalid inputs as zero instead of NaN', () => {
    expect(calculateDrinks({ players: Number.NaN, durationMinutes: 61, ozPerSip: 1 }).totalOz).toBe(0);
  });
});
