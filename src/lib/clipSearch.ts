import { extractYouTubeVideoId } from '@/lib/utils';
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
}

function clipVideoId(clip: Clip): string | null {
  return (clip.videoId && clip.videoId.length === 11 ? clip.videoId : null) || extractYouTubeVideoId(clip.url);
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
      hits.push({
        videoId,
        title: clip.title?.trim() || `Clip from ${hour.name}`,
        channel: clip.channel?.trim() || hour.userDisplayName || '',
        hourName: hour.name,
        hourId: hour.id,
        url: clip.url,
        start: clip.start || 0,
      });
    }
  }

  return hits;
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
