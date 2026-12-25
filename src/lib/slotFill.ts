import { createEmptyClip, normalizeClip } from '@/lib/clips';
import { clipVideoId } from '@/lib/playback';
import { watchUrlForVideo } from '@/lib/youtubeParse';
import type { Clip } from '@/store/usePowerHourStore';

export const POWER_HOUR_SLOT_COUNT = 61;

export type ImportMode = 'fill-empty' | 'replace';

export interface ImportableClip {
  videoId: string;
  start?: number | null;
  title?: string;
  channel?: string;
  url?: string;
}

export interface SlotFillResult {
  clips: Clip[];
  applied: number;
  skippedExisting: number;
  leftover: number;
}

function clipFromImport(imported: ImportableClip, slot: number, existing?: Clip): Clip {
  const start = Math.max(0, imported.start || 0);
  return normalizeClip({
    id: existing?.id,
    slot,
    url: imported.url || watchUrlForVideo(imported.videoId, start),
    start,
    end: start + 60,
    videoId: imported.videoId,
    title: imported.title,
    channel: imported.channel,
    thumbnail: `https://i.ytimg.com/vi/${imported.videoId}/mqdefault.jpg`,
  }, slot);
}

function existingVideoIds(clips: Clip[]): Set<string> {
  const ids = new Set<string>();
  for (const clip of clips) {
    const videoId = clipVideoId(clip);
    if (videoId) ids.add(videoId);
  }
  return ids;
}

export function applyImportedClips(
  existing: Clip[],
  imported: ImportableClip[],
  mode: ImportMode,
): SlotFillResult {
  const base = Array.from({ length: POWER_HOUR_SLOT_COUNT }, (_, index) => {
    const current = existing[index];
    return current ? normalizeClip(current, index + 1) : createEmptyClip(index + 1);
  });

  if (mode === 'replace') {
    const next = base.map((_, index) => createEmptyClip(index + 1));
    const appliedClips = imported.slice(0, POWER_HOUR_SLOT_COUNT);
    appliedClips.forEach((item, index) => {
      next[index] = clipFromImport(item, index + 1, base[index]);
    });
    return {
      clips: next,
      applied: appliedClips.length,
      skippedExisting: 0,
      leftover: Math.max(0, imported.length - appliedClips.length),
    };
  }

  const occupied = existingVideoIds(base.filter((clip) => clip.url));
  const next = [...base];
  let applied = 0;
  let skippedExisting = 0;
  let considered = 0;

  for (let slotIndex = 0; slotIndex < next.length && considered < imported.length; slotIndex += 1) {
    if (next[slotIndex].url) continue;

    while (considered < imported.length) {
      const candidate = imported[considered];
      considered += 1;
      if (occupied.has(candidate.videoId)) {
        skippedExisting += 1;
        continue;
      }
      next[slotIndex] = clipFromImport(candidate, slotIndex + 1, next[slotIndex]);
      occupied.add(candidate.videoId);
      applied += 1;
      break;
    }
  }

  return {
    clips: next,
    applied,
    skippedExisting,
    leftover: Math.max(0, imported.length - considered),
  };
}

export function nextOpenSlotIndex(clips: Clip[], preferredIndex?: number): number | null {
  if (
    preferredIndex != null
    && preferredIndex >= 0
    && preferredIndex < clips.length
    && !clips[preferredIndex]?.url
  ) {
    return preferredIndex;
  }
  const empty = clips.findIndex((clip) => !clip.url);
  return empty >= 0 ? empty : null;
}

export function placeClipInSlot(clips: Clip[], slotIndex: number, imported: ImportableClip): Clip[] {
  const next = clips.map((clip, index) => normalizeClip(clip, index + 1));
  if (slotIndex < 0 || slotIndex >= next.length) return next;
  next[slotIndex] = clipFromImport(imported, slotIndex + 1, next[slotIndex]);
  return next;
}
