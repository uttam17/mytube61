import { describe, expect, it } from 'vitest';
import {
  applyCatalogClipMeta,
  catalogClipThumbnailUrl,
  catalogHitsNeedingMeta,
  filterCatalogClips,
  flattenCatalogClips,
} from '@/lib/clipSearch';
import type { CatalogPowerHour } from '@/lib/publicCatalog';

const hours: CatalogPowerHour[] = [
  {
    id: 'hour-1',
    name: '2000s Pop',
    isPublic: true,
    userId: 'u1',
    userDisplayName: 'Ada',
    createdAtMs: 1,
    clips: [
      {
        id: 'c1',
        slot: 1,
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        start: 0,
        end: 60,
        videoId: 'dQw4w9WgXcQ',
        title: 'Never Gonna Give You Up',
        channel: 'Rick Astley',
      },
      {
        id: 'c2',
        slot: 2,
        url: 'https://www.youtube.com/watch?v=oHg5SJYRHA0',
        start: 10,
        end: 70,
        videoId: 'oHg5SJYRHA0',
        title: 'Rick Roll HD',
        channel: 'Archive',
      },
    ],
  },
  {
    id: 'hour-2',
    name: 'Indie Night',
    isPublic: true,
    userId: 'u2',
    userDisplayName: 'Bea',
    createdAtMs: 2,
    clips: [
      {
        id: 'c3',
        slot: 1,
        url: 'https://youtu.be/oHg5SJYRHA0',
        start: 0,
        end: 60,
        title: 'Untitled indie',
        channel: 'Someone',
      },
    ],
  },
];

const legacyHours: CatalogPowerHour[] = [
  {
    id: 'bach',
    name: "Kyle's Bach",
    isPublic: true,
    userId: 'u3',
    userDisplayName: 'Kyle',
    createdAtMs: 3,
    clips: [
      {
        id: 'legacy-1',
        slot: 1,
        url: 'https://www.youtube.com/watch?v=CD-E-LDc384',
        start: 0,
        end: 60,
        videoId: 'CD-E-LDc384',
      },
    ],
  },
];

describe('catalog clip search filtering', () => {
  it('flattens public hour clips and filters by title, channel, or hour name', () => {
    const hits = flattenCatalogClips(hours);
    expect(hits).toHaveLength(3);
    expect(filterCatalogClips(hits, 'astley').map((hit) => hit.videoId)).toEqual(['dQw4w9WgXcQ']);
    expect(filterCatalogClips(hits, 'indie night')).toHaveLength(1);
    expect(filterCatalogClips(hits, 'rick').length).toBeGreaterThanOrEqual(2);
    expect(filterCatalogClips(hits, 'missing-query')).toEqual([]);
    expect(filterCatalogClips(hits, '  ')).toHaveLength(3);
  });

  it('hydrates missing Firestore titles so song-name search works on legacy hours', () => {
    const hits = flattenCatalogClips(legacyHours);
    expect(hits[0].needsMeta).toBe(true);
    expect(hits[0].title).toBe('');
    expect(filterCatalogClips(hits, 'Metallica')).toEqual([]);
    expect(catalogHitsNeedingMeta(hits)).toEqual(['CD-E-LDc384']);

    const hydrated = applyCatalogClipMeta(hits, 'CD-E-LDc384', {
      title: 'Metallica - Enter Sandman',
      channel: 'Metallica',
    });
    expect(hydrated[0].title).toBe('Metallica - Enter Sandman');
    expect(hydrated[0].channel).toBe('Metallica');
    expect(hydrated[0].needsMeta).toBe(false);
    expect(filterCatalogClips(hydrated, 'Metallica').map((hit) => hit.videoId)).toEqual(['CD-E-LDc384']);
    expect(filterCatalogClips(hydrated, 'Sandman')).toHaveLength(1);
    expect(catalogClipThumbnailUrl('CD-E-LDc384')).toBe('https://i.ytimg.com/vi/CD-E-LDc384/mqdefault.jpg');
  });
});
