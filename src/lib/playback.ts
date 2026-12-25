import { extractYouTubeVideoId } from '@/lib/utils';
import type { Clip } from '@/store/usePowerHourStore';

export const LAST_SLOT_INDEX = 60;

export function clipVideoId(clip: Clip | undefined): string | null {
  if (!clip) return null;
  return extractYouTubeVideoId(clip.url) || (clip.videoId && clip.videoId.length === 11 ? clip.videoId : null);
}

export function findPlayableSlot(
  clips: Clip[],
  fromIndex: number,
  direction: 1 | -1,
): number | null {
  for (let index = fromIndex; index >= 0 && index < clips.length; index += direction) {
    if (clipVideoId(clips[index])) return index;
  }
  return null;
}

export function firstPlayableVideoId(clips: Clip[]): string | null {
  for (const clip of clips) {
    const videoId = clipVideoId(clip);
    if (videoId) return videoId;
  }
  return null;
}
