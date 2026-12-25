import catalog from '@/data/seededHours.json';
import type { CatalogPowerHour } from '@/lib/publicCatalog';
import type { Clip } from '@/store/usePowerHourStore';

export interface SeededClip extends Clip {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

export interface SeededPowerHour extends CatalogPowerHour {
  blurb: string;
  categories: string[];
  clips: SeededClip[];
  seeded: true;
}

interface SeededCatalogFile {
  generatedAt: string;
  source: string;
  hourCount: number;
  uniqueVideoCount: number;
  hours: SeededPowerHour[];
}

const data = catalog as SeededCatalogFile;

export const SEEDED_CATALOG_META = {
  generatedAt: data.generatedAt,
  source: data.source,
  hourCount: data.hourCount,
  uniqueVideoCount: data.uniqueVideoCount,
};

export const SEEDED_HOURS: SeededPowerHour[] = data.hours.map((hour) => ({
  ...hour,
  isPublic: true,
  seeded: true as const,
  status: 'saved' as const,
}));

export const SEEDED_HOUR_IDS = new Set(SEEDED_HOURS.map((hour) => hour.id));

export function isSeededHourId(id: string | null | undefined): boolean {
  return Boolean(id && SEEDED_HOUR_IDS.has(id));
}

export function getSeededHour(id: string | null | undefined): SeededPowerHour | null {
  if (!id) return null;
  return SEEDED_HOURS.find((hour) => hour.id === id) ?? null;
}

export function getSeededCatalogHours(): CatalogPowerHour[] {
  return SEEDED_HOURS;
}

export function getSeededHoursByCategory(slug: string): SeededPowerHour[] {
  if (!slug || slug === 'all') return SEEDED_HOURS;
  return SEEDED_HOURS.filter((hour) => hour.categories.includes(slug));
}

export function getFeaturedSeededHour(): SeededPowerHour {
  return SEEDED_HOURS[0];
}
