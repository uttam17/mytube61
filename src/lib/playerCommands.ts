import { clipVideoId } from '@/lib/playback';
import type { Clip } from '@/store/usePowerHourStore';

export function getPowerHourPlayer() {
  if (typeof window === 'undefined') return null;
  return window.__powerHourPlayer ?? null;
}

export function pausePowerHourPlayer(): void {
  try {
    getPowerHourPlayer()?.pauseVideo();
  } catch {
    // Player may not be ready yet.
  }
}

export function playPowerHourPlayer(): void {
  try {
    getPowerHourPlayer()?.playVideo();
  } catch {
    // Player may not be ready yet.
  }
}

export function loadAndPlayClip(clip: Clip | undefined): boolean {
  const player = getPowerHourPlayer();
  const videoId = clipVideoId(clip);
  if (!player || !videoId || !clip) return false;
  try {
    player.loadVideoById({
      videoId,
      startSeconds: clip.start || 0,
    });
    player.playVideo();
    return true;
  } catch {
    return false;
  }
}

export function cueClip(clip: Clip | undefined): boolean {
  const player = getPowerHourPlayer();
  const videoId = clipVideoId(clip);
  if (!player || !videoId || !clip) return false;
  try {
    player.cueVideoById({
      videoId,
      startSeconds: clip.start || 0,
    });
    return true;
  } catch {
    return false;
  }
}
