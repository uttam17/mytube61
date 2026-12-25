import { describe, expect, it } from 'vitest';
import { getSeededHoursByCategory } from '@/data/seededHours';
import { filterHoursByCategory } from '@/lib/catalogMerge';
import {
  POWER_HOUR_CATEGORIES,
  getPowerHourCategory,
  isPowerHourCategorySlug,
} from '@/lib/powerHourCategories';

describe('power hour category lookup and filtering', () => {
  it('looks up the static SEO category slugs', () => {
    expect(POWER_HOUR_CATEGORIES.map((category) => category.slug)).toEqual([
      '90s',
      '2000s',
      '2010s',
      '80s',
      'hip-hop',
      'pop',
      'rock',
      'country',
      'edm',
      'party-classics',
    ]);
    expect(getPowerHourCategory('90s')?.title).toMatch(/90s/i);
    expect(isPowerHourCategorySlug('hip-hop')).toBe(true);
    expect(isPowerHourCategorySlug('not-a-category')).toBe(false);
    expect(getPowerHourCategory('missing')).toBeUndefined();
  });

  it('returns matching curated hours for /power-hours/[slug]', () => {
    for (const category of POWER_HOUR_CATEGORIES) {
      const hours = getSeededHoursByCategory(category.slug);
      expect(hours.length).toBeGreaterThan(0);
      expect(hours.every((hour) => hour.categories.includes(category.slug))).toBe(true);
      expect(filterHoursByCategory(hours, category.slug)).toHaveLength(hours.length);
    }
  });
});
