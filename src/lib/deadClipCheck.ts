import { clipVideoId } from '@/lib/playback';
import type { YoutubeMeta } from '@/lib/youtubeMeta';
import type { Clip } from '@/store/usePowerHourStore';

export type ClipCheckStatus = 'unchecked' | 'ok' | 'unavailable';

export interface ClipCheckEntry {
  slotIndex: number;
  slot: number;
  videoId: string | null;
  status: ClipCheckStatus;
  title?: string;
}

export interface ClipCheckProgress {
  checked: number;
  total: number;
}

export function populatedClipEntries(clips: Clip[]): ClipCheckEntry[] {
  return clips.flatMap((clip, slotIndex) => {
    if (!clip.url) return [];
    return [{
      slotIndex,
      slot: clip.slot || slotIndex + 1,
      videoId: clipVideoId(clip),
      status: 'unchecked' as const,
      title: clip.title,
    }];
  });
}

export function classifyClipAvailability(videoId: string | null, meta: YoutubeMeta | null): ClipCheckStatus {
  if (!videoId) return 'unavailable';
  return meta?.title ? 'ok' : 'unavailable';
}

export function applyClipCheckResult(
  entries: ClipCheckEntry[],
  slotIndex: number,
  status: ClipCheckStatus,
  title?: string,
): ClipCheckEntry[] {
  return entries.map((entry) => (
    entry.slotIndex === slotIndex
      ? { ...entry, status, title: title || entry.title }
      : entry
  ));
}

export function unavailableClipEntries(entries: ClipCheckEntry[]): ClipCheckEntry[] {
  return entries.filter((entry) => entry.status === 'unavailable');
}

export function clipCheckProgress(entries: ClipCheckEntry[]): ClipCheckProgress {
  return {
    checked: entries.filter((entry) => entry.status !== 'unchecked').length,
    total: entries.length,
  };
}

export function unavailableSlotIndexes(entries: ClipCheckEntry[]): number[] {
  return unavailableClipEntries(entries).map((entry) => entry.slotIndex);
}
