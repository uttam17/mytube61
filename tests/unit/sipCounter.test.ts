import { describe, expect, it } from 'vitest';
import {
  calculateSipCounter,
  clipNumberFromIndex,
  sipMilestoneCallout,
  sipSizeOz,
} from '@/lib/sipCounter';

describe('sip / beer counter math', () => {
  it('maps clip index to 1-based sip progress out of 61', () => {
    expect(clipNumberFromIndex(0)).toBe(1);
    expect(clipNumberFromIndex(17)).toBe(18);
    expect(clipNumberFromIndex(60)).toBe(61);
  });

  it('uses light, standard, heavy, and water sip sizes', () => {
    expect(sipSizeOz('light')).toBe(0.5);
    expect(sipSizeOz('standard')).toBe(1);
    expect(sipSizeOz('heavy')).toBe(1.5);
    expect(sipSizeOz('water')).toBe(0);
  });

  it('shows running ounces and 12 oz beer equivalents', () => {
    const standard = calculateSipCounter(17, 'standard');
    expect(standard.sips).toBe(18);
    expect(standard.totalOz).toBe(18);
    expect(standard.beers).toBe(1.5);
    expect(standard.summary).toBe('18 sips · 1.5 beers');

    const light = calculateSipCounter(17, 'light');
    expect(light.totalOz).toBe(9);
    expect(light.beers).toBe(0.75);

    const heavy = calculateSipCounter(7, 'heavy');
    expect(heavy.sips).toBe(8);
    expect(heavy.totalOz).toBe(12);
    expect(heavy.beers).toBe(1);

    const water = calculateSipCounter(17, 'water');
    expect(water.waterMode).toBe(true);
    expect(water.totalOz).toBe(0);
    expect(water.beers).toBe(0);
    expect(water.summary).toBe('18 sips · Water / NA');
  });

  it('returns milestone callouts at clips 15, 30, 45, 60, and 61', () => {
    expect(sipMilestoneCallout(15)).toBe('15 sips in');
    expect(sipMilestoneCallout(30)).toBe('Halfway!');
    expect(sipMilestoneCallout(45)).toBe('45 sips in');
    expect(sipMilestoneCallout(60)).toBe('Power Hour Complete!');
    expect(sipMilestoneCallout(61)).toBe('MyTube61 Bonus!');
    expect(sipMilestoneCallout(14)).toBeNull();
    expect(calculateSipCounter(29, 'standard').milestone).toBe('Halfway!');
    expect(calculateSipCounter(59, 'standard').milestone).toBe('Power Hour Complete!');
    expect(calculateSipCounter(60, 'standard').milestone).toBe('MyTube61 Bonus!');
  });
});
