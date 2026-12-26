import { SEEDED_HOURS } from '@/data/seededHours';

export interface VerifiedSong {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  start: number;
  categories: string[];
  hourNames: string[];
  hourBlurbs: string[];
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

let cachedSongs: VerifiedSong[] | null = null;
let cachedIds: Set<string> | null = null;

export function getVerifiedCatalogSongs(): VerifiedSong[] {
  if (cachedSongs) return cachedSongs;

  const byId = new Map<string, VerifiedSong>();
  for (const hour of SEEDED_HOURS) {
    for (const clip of hour.clips) {
      if (!clip.videoId || !YT_ID.test(clip.videoId)) continue;
      const existing = byId.get(clip.videoId);
      if (existing) {
        for (const category of hour.categories) {
          if (!existing.categories.includes(category)) existing.categories.push(category);
        }
        if (!existing.hourNames.includes(hour.name)) existing.hourNames.push(hour.name);
        if (hour.blurb && !existing.hourBlurbs.includes(hour.blurb)) existing.hourBlurbs.push(hour.blurb);
        continue;
      }
      byId.set(clip.videoId, {
        videoId: clip.videoId,
        title: clip.title,
        channel: clip.channel,
        thumbnail: clip.thumbnail || `https://i.ytimg.com/vi/${clip.videoId}/mqdefault.jpg`,
        start: clip.start || 0,
        categories: [...hour.categories],
        hourNames: [hour.name],
        hourBlurbs: hour.blurb ? [hour.blurb] : [],
      });
    }
  }

  cachedSongs = [...byId.values()];
  cachedIds = new Set(cachedSongs.map((song) => song.videoId));
  return cachedSongs;
}

export function getVerifiedCatalogIds(): Set<string> {
  if (!cachedIds) getVerifiedCatalogSongs();
  return cachedIds ?? new Set();
}

export function getVerifiedSong(videoId: string): VerifiedSong | null {
  return getVerifiedCatalogSongs().find((song) => song.videoId === videoId) ?? null;
}

export function compactVerifiedCatalogIndex(limit?: number): string {
  const songs = getVerifiedCatalogSongs();
  const slice = typeof limit === 'number' ? songs.slice(0, limit) : songs;
  return slice
    .map((song) => `${song.videoId}|${song.title}|${song.channel}|${song.categories.join(',')}`)
    .join('\n');
}
