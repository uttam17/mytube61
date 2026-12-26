import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { mergeCatalogHours } from '@/lib/catalogMerge';
import { getSeededCatalogHours } from '@/data/seededHours';
import type { Clip } from '@/store/usePowerHourStore';

export const PUBLIC_CATALOG_PAGE_SIZE = 12;
const CACHE_KEY = 'mytube61.publicCatalog.v1';

export interface CatalogPowerHour {
  id: string;
  name: string;
  isPublic: boolean;
  userId: string;
  userDisplayName: string;
  clips: Clip[];
  createdAtMs: number | null;
  thumbnailUrl?: string;
  status?: 'draft' | 'saved';
  categories?: string[];
  blurb?: string;
  seeded?: boolean;
}

interface CatalogCachePayload {
  items: CatalogPowerHour[];
  fetchedAt: number;
  pageSize: number;
}

let memoryCache: CatalogCachePayload | null = null;

function readSessionCache(): CatalogCachePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CatalogCachePayload;
    if (!Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSessionCache(payload: CatalogCachePayload) {
  memoryCache = payload;
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or private-mode failures; memory cache still helps this session.
  }
}

export function readCachedPublicCatalog(): CatalogPowerHour[] | null {
  const seeded = getSeededCatalogHours();
  if (memoryCache?.items.length) return mergeCatalogHours(seeded, memoryCache.items);
  const session = readSessionCache();
  if (session?.items.length) {
    memoryCache = session;
    return mergeCatalogHours(seeded, session.items);
  }
  return seeded.length ? seeded : null;
}

function toCreatedAtMs(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  if ('toMillis' in value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  if ('toDate' in value && typeof value.toDate === 'function') {
    const date = value.toDate();
    return date instanceof Date ? date.getTime() : null;
  }
  return null;
}

function slimClips(raw: unknown): Clip[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((clip, index) => {
    const record = clip && typeof clip === 'object' ? (clip as Record<string, unknown>) : {};
    return {
      id: typeof record.id === 'string' ? record.id : `clip-${index + 1}`,
      slot: typeof record.slot === 'number' ? record.slot : index + 1,
      url: typeof record.url === 'string' ? record.url : '',
      start: typeof record.start === 'number' ? record.start : 0,
      end: typeof record.end === 'number' ? record.end : 60,
      thumbnail: typeof record.thumbnail === 'string' ? record.thumbnail : undefined,
      videoId: typeof record.videoId === 'string' ? record.videoId : undefined,
      title: typeof record.title === 'string' ? record.title : undefined,
      channel: typeof record.channel === 'string' ? record.channel : undefined,
    };
  });
}

export const PUBLIC_CATALOG_SEARCH_SIZE = 40;

export async function fetchPublicCatalog(pageSize = PUBLIC_CATALOG_PAGE_SIZE): Promise<CatalogPowerHour[]> {
  const publicQuery = query(
    collection(db, 'powerhours'),
    where('isPublic', '==', true),
    limit(pageSize),
  );
  const snapshot = await getDocs(publicQuery);

  // Creator names come from the hour document itself so the grid never waits on per-user profile reads.
  const items = snapshot.docs
    .map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        name: typeof data.name === 'string' ? data.name : 'UNTITLED',
        isPublic: true,
        userId: typeof data.userId === 'string' ? data.userId : '',
        userDisplayName: typeof data.userDisplayName === 'string' ? data.userDisplayName : 'Anonymous',
        clips: slimClips(data.clips),
        createdAtMs: toCreatedAtMs(data.createdAt),
        thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : undefined,
        status: data.status === 'draft' ? 'draft' : 'saved',
      } satisfies CatalogPowerHour;
    })
    .filter((item) => item.status !== 'draft');

  writeSessionCache({
    items,
    fetchedAt: Date.now(),
    pageSize,
  });

  return mergeCatalogHours(getSeededCatalogHours(), items);
}

export async function fetchMergedPublicCatalog(pageSize = PUBLIC_CATALOG_PAGE_SIZE): Promise<CatalogPowerHour[]> {
  try {
    return await fetchPublicCatalog(pageSize);
  } catch (error) {
    console.error('Public catalog fetch failed; showing seeded hours.', error);
    return getSeededCatalogHours();
  }
}
