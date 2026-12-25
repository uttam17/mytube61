import { extractYouTubeVideoId } from '@/lib/utils';
import type { YoutubeMeta } from '@/lib/youtubeMeta';
import type { CatalogPowerHour } from '@/lib/publicCatalog';
import type { Clip } from '@/store/usePowerHourStore';

export interface CatalogClipHit {
  videoId: string;
  title: string;
  channel: string;
  hourName: string;
  hourId: string;
  url: string;
  start: number;
  needsMeta: boolean;
}

function clipVideoId(clip: Clip): string | null {
  return (clip.videoId && clip.videoId.length === 11 ? clip.videoId : null) || extractYouTubeVideoId(clip.url);
}

export function catalogClipThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function catalogClipDisplayTitle(hit: CatalogClipHit): string {
  if (hit.title.trim()) return hit.title.trim();
  return hit.needsMeta ? 'Resolving title…' : hit.videoId;
}

export function flattenCatalogClips(hours: CatalogPowerHour[]): CatalogClipHit[] {
  const hits: CatalogClipHit[] = [];
  const seen = new Set<string>();

  for (const hour of hours) {
    for (const clip of hour.clips) {
      const videoId = clipVideoId(clip);
      if (!videoId || !clip.url) continue;
      const key = `${hour.id}:${videoId}:${clip.start || 0}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const storedTitle = clip.title?.trim() || '';
      const storedChannel = clip.channel?.trim() || '';
      hits.push({
        videoId,
        title: storedTitle,
        channel: storedChannel,
        hourName: hour.name,
        hourId: hour.id,
        url: clip.url,
        start: clip.start || 0,
        needsMeta: !storedTitle,
      });
    }
  }

  return hits;
}

export function catalogHitsNeedingMeta(hits: CatalogClipHit[]): string[] {
  return [...new Set(hits.filter((hit) => hit.needsMeta).map((hit) => hit.videoId))];
}

export function applyCatalogClipMeta(
  hits: CatalogClipHit[],
  videoId: string,
  meta: YoutubeMeta | null,
): CatalogClipHit[] {
  return hits.map((hit) => {
    if (hit.videoId !== videoId || !hit.needsMeta) return hit;
    if (!meta?.title) {
      return { ...hit, needsMeta: false };
    }
    return {
      ...hit,
      title: meta.title,
      channel: meta.channel || hit.channel,
      needsMeta: false,
    };
  });
}

export function filterCatalogClips(hits: CatalogClipHit[], query: string): CatalogClipHit[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return hits;
  return hits.filter((hit) => {
    return hit.title.toLowerCase().includes(needle)
      || hit.channel.toLowerCase().includes(needle)
      || hit.hourName.toLowerCase().includes(needle)
      || hit.videoId.toLowerCase().includes(needle);
  });
}
