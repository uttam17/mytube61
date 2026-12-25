import { describe, expect, it } from 'vitest';
import { SEEDED_HOURS } from '@/data/seededHours';
import { mergeCatalogHours } from '@/lib/catalogMerge';
import { VALID_CATEGORY_SLUGS } from '@/lib/powerHourCategories';
import type { CatalogPowerHour } from '@/lib/publicCatalog';

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

describe('seeded catalog integrity', () => {
  it('ships at least 30 unique non-empty hours with real clip metadata', () => {
    expect(SEEDED_HOURS.length).toBeGreaterThanOrEqual(30);
    const hourIds = new Set(SEEDED_HOURS.map((hour) => hour.id));
    expect(hourIds.size).toBe(SEEDED_HOURS.length);

    for (const hour of SEEDED_HOURS) {
      expect(hour.clips.length).toBeGreaterThan(0);
      expect(hour.clips).toHaveLength(61);
      expect(hour.categories.length).toBeGreaterThan(0);
      for (const slug of hour.categories) {
        expect(VALID_CATEGORY_SLUGS.has(slug)).toBe(true);
      }
      for (const clip of hour.clips) {
        expect(clip.videoId).toMatch(YT_ID);
        expect(clip.title.trim().length).toBeGreaterThan(0);
        expect(clip.channel.trim().length).toBeGreaterThan(0);
        expect(clip.thumbnail).toBe(`https://i.ytimg.com/vi/${clip.videoId}/mqdefault.jpg`);
      }
    }
  });
});

describe('seeded and Firestore catalog merging', () => {
  it('keeps seeded hours first and drops duplicate IDs', () => {
    const live: CatalogPowerHour[] = [
      {
        id: SEEDED_HOURS[0].id,
        name: 'Should not replace curated hour',
        isPublic: true,
        userId: 'live',
        userDisplayName: 'Live',
        clips: [],
        createdAtMs: 1,
      },
      {
        id: 'firestore-hour-1',
        name: 'Community Hour',
        isPublic: true,
        userId: 'live',
        userDisplayName: 'Live',
        clips: [],
        createdAtMs: 2,
      },
    ];

    const merged = mergeCatalogHours(SEEDED_HOURS, live);
    expect(merged[0].id).toBe(SEEDED_HOURS[0].id);
    expect(merged[0].name).toBe(SEEDED_HOURS[0].name);
    expect(merged.some((hour) => hour.id === 'firestore-hour-1')).toBe(true);
    expect(merged.filter((hour) => hour.id === SEEDED_HOURS[0].id)).toHaveLength(1);
    expect(new Set(merged.map((hour) => hour.id)).size).toBe(merged.length);
  });
});
