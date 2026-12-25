import type { CatalogPowerHour } from '@/lib/publicCatalog';

export function mergeCatalogHours(
  seeded: CatalogPowerHour[],
  live: CatalogPowerHour[],
): CatalogPowerHour[] {
  const seen = new Set<string>();
  const merged: CatalogPowerHour[] = [];

  for (const hour of [...seeded, ...live]) {
    if (!hour?.id || seen.has(hour.id)) continue;
    seen.add(hour.id);
    merged.push(hour);
  }

  return merged;
}

export function hourMatchesCategory(
  hour: Pick<CatalogPowerHour, 'name' | 'categories'>,
  slug: string,
): boolean {
  if (!slug || slug === 'all') return true;
  if (hour.categories?.includes(slug)) return true;
  const needle = slug.replace(/-/g, ' ').toLowerCase();
  return hour.name.toLowerCase().includes(needle);
}

export function filterHoursByCategory<T extends Pick<CatalogPowerHour, 'name' | 'categories'>>(
  hours: T[],
  slug: string,
): T[] {
  return hours.filter((hour) => hourMatchesCategory(hour, slug));
}
