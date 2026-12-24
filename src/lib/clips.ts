import type { Clip } from '@/store/usePowerHourStore';

export function toFiniteNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function createId(): string {
  return crypto.randomUUID?.() || Math.random().toString(36).substring(7);
}

export function createEmptyClip(slot: number): Clip {
  return {
    id: createId(),
    slot,
    url: '',
    start: 0,
    end: 60,
  };
}

export function normalizeClip(raw: unknown, fallbackSlot: number): Clip {
  const clip = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const slot = Math.min(61, Math.max(1, Math.round(toFiniteNumber(clip.slot, fallbackSlot))));
  const start = Math.max(0, toFiniteNumber(clip.start, 0));
  let end = toFiniteNumber(clip.end, start + 60);
  if (end <= start) end = start + 60;

  return {
    id: typeof clip.id === 'string' && clip.id ? clip.id : createId(),
    slot,
    url: typeof clip.url === 'string' ? clip.url : '',
    start,
    end,
    thumbnail: typeof clip.thumbnail === 'string' ? clip.thumbnail : undefined,
    videoId: typeof clip.videoId === 'string' ? clip.videoId : undefined,
    title: typeof clip.title === 'string' && clip.title.trim() ? clip.title.trim() : undefined,
    channel: typeof clip.channel === 'string' && clip.channel.trim() ? clip.channel.trim() : undefined,
  };
}

export function normalizeClips(rawClips: unknown): Clip[] {
  if (!Array.isArray(rawClips)) return [];
  return rawClips.map((clip, index) => normalizeClip(clip, index + 1));
}

export function clipsForSave(clips: Clip[]): Clip[] {
  return clips
    .filter((clip) => clip.url !== '')
    .map((clip, index) => normalizeClip(clip, index + 1));
}
