import { describe, expect, it } from 'vitest';
import { createEmptyClip } from '@/lib/clips';
import { applyImportedClips, nextOpenSlotIndex, placeClipInSlot } from '@/lib/slotFill';
import type { Clip } from '@/store/usePowerHourStore';

function emptyHour(): Clip[] {
  return Array.from({ length: 61 }, (_, index) => createEmptyClip(index + 1));
}

describe('slot fill modes', () => {
  it('fills empty slots and preserves existing clips', () => {
    const clips = emptyHour();
    clips[0] = { ...clips[0], url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' };
    const result = applyImportedClips(clips, [
      { videoId: 'oHg5SJYRHA0', title: 'Second' },
      { videoId: 'dQw4w9WgXcQ', title: 'Already there' },
    ], 'fill-empty');

    expect(result.clips[0].videoId).toBe('dQw4w9WgXcQ');
    expect(result.clips[1].videoId).toBe('oHg5SJYRHA0');
    expect(result.applied).toBe(1);
    expect(result.skippedExisting).toBe(1);
  });

  it('replaces from clip #1 and reports leftover imports past 61', () => {
    const clips = emptyHour();
    clips[5] = { ...clips[5], url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' };
    const imported = Array.from({ length: 63 }, (_, index) => ({
      videoId: `aaaaaaaaa${String(index).padStart(2, '0')}`.slice(0, 11),
    }));
    const result = applyImportedClips(clips, imported, 'replace');
    expect(result.clips[0].videoId).toBe(imported[0].videoId);
    expect(result.clips[5].videoId).toBe(imported[5].videoId);
    expect(result.applied).toBe(61);
    expect(result.leftover).toBe(2);
    expect(result.clips.filter((clip) => clip.url)).toHaveLength(61);
  });

  it('adds a searched clip to the selected empty slot or the next open slot', () => {
    const clips = emptyHour();
    clips[0] = { ...clips[0], url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' };
    expect(nextOpenSlotIndex(clips, 0)).toBe(1);
    expect(nextOpenSlotIndex(clips, 4)).toBe(4);
    const placed = placeClipInSlot(clips, 4, { videoId: 'oHg5SJYRHA0', title: 'Hit', start: 12 });
    expect(placed[4].videoId).toBe('oHg5SJYRHA0');
    expect(placed[4].start).toBe(12);
    expect(placed[4].end).toBe(72);
  });
});
