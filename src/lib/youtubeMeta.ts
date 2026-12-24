import { extractYouTubeVideoId } from '@/lib/utils';

export interface YoutubeMeta {
  title: string;
  channel: string;
}

const STORAGE_KEY = 'mytube61.youtubeMeta.v1';
const CONCURRENCY = 6;

const memoryCache = new Map<string, YoutubeMeta | null>();
const inflight = new Map<string, Promise<YoutubeMeta | null>>();

function readStorageCache(): Record<string, YoutubeMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, YoutubeMeta>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorageCache(videoId: string, meta: YoutubeMeta) {
  if (typeof window === 'undefined') return;
  try {
    const current = readStorageCache();
    current[videoId] = meta;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore quota / private-mode failures; memory cache still helps this session.
  }
}

function readCachedMeta(videoId: string): YoutubeMeta | null | undefined {
  if (memoryCache.has(videoId)) return memoryCache.get(videoId);
  const stored = readStorageCache()[videoId];
  if (stored?.title) {
    memoryCache.set(videoId, stored);
    return stored;
  }
  return undefined;
}

async function fetchNoembed(videoId: string): Promise<YoutubeMeta | null> {
  const url = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const data = (await response.json()) as { title?: unknown; author_name?: unknown; error?: unknown };
  if (data.error || typeof data.title !== 'string' || !data.title.trim()) return null;
  return {
    title: data.title.trim(),
    channel: typeof data.author_name === 'string' ? data.author_name.trim() : '',
  };
}

export async function fetchYoutubeMeta(videoId: string): Promise<YoutubeMeta | null> {
  const cached = readCachedMeta(videoId);
  if (cached !== undefined) return cached;

  const pending = inflight.get(videoId);
  if (pending) return pending;

  const request = fetchNoembed(videoId)
    .then((meta) => {
      memoryCache.set(videoId, meta);
      if (meta) writeStorageCache(videoId, meta);
      return meta;
    })
    .catch(() => {
      memoryCache.set(videoId, null);
      return null;
    })
    .finally(() => {
      inflight.delete(videoId);
    });

  inflight.set(videoId, request);
  return request;
}

export async function fetchYoutubeMetaMap(
  videoIds: string[],
  concurrency = CONCURRENCY,
): Promise<Record<string, YoutubeMeta | null>> {
  const uniqueIds = [...new Set(videoIds.filter(Boolean))];
  const results: Record<string, YoutubeMeta | null> = {};
  let index = 0;

  async function worker() {
    while (index < uniqueIds.length) {
      const current = uniqueIds[index];
      index += 1;
      results[current] = await fetchYoutubeMeta(current);
    }
  }

  const workerCount = Math.min(concurrency, uniqueIds.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

export function clipDisplayTitle(slot: number, title: string | undefined): string {
  if (title?.trim()) return title.trim();
  return `Clip #${String(slot).padStart(2, '0')}`;
}

export function youtubeIdFromClip(url: string, videoId?: string): string | null {
  return videoId || extractYouTubeVideoId(url);
}
