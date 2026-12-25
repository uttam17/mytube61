import { describe, expect, it } from 'vitest';
import { createEmptyClip } from '@/lib/clips';
import {
  applyClipCheckResult,
  classifyClipAvailability,
  clipCheckProgress,
  populatedClipEntries,
  unavailableClipEntries,
  unavailableSlotIndexes,
} from '@/lib/deadClipCheck';

describe('dead-clip validation state', () => {
  it('classifies missing IDs and failed metadata as unavailable', () => {
    expect(classifyClipAvailability(null, null)).toBe('unavailable');
    expect(classifyClipAvailability('dQw4w9WgXcQ', null)).toBe('unavailable');
    expect(classifyClipAvailability('dQw4w9WgXcQ', { title: 'Never Gonna Give You Up', channel: 'Rick Astley' })).toBe('ok');
  });

  it('tracks progress and unavailable slots for the editor badges', () => {
    const clips = Array.from({ length: 61 }, (_, index) => createEmptyClip(index + 1));
    clips[0] = { ...clips[0], url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ', title: 'Alive' };
    clips[2] = { ...clips[2], url: 'https://www.youtube.com/watch?v=ooooooooooo', videoId: 'ooooooooooo' };

    let entries = populatedClipEntries(clips);
    expect(entries).toHaveLength(2);
    expect(clipCheckProgress(entries)).toEqual({ checked: 0, total: 2 });

    entries = applyClipCheckResult(entries, 0, 'ok', 'Alive');
    entries = applyClipCheckResult(entries, 2, 'unavailable');
    expect(clipCheckProgress(entries)).toEqual({ checked: 2, total: 2 });
    expect(unavailableClipEntries(entries).map((entry) => entry.slotIndex)).toEqual([2]);
    expect(unavailableSlotIndexes(entries)).toEqual([2]);
  });
});
