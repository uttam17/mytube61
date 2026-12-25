import { describe, expect, it } from 'vitest';
import {
  extractPlaylistId,
  extractPlaylistIds,
  parseBulkClipPaste,
  parseYoutubeClipInput,
  parseYoutubeTimestamp,
} from '@/lib/youtubeParse';

describe('YouTube timestamp parsing', () => {
  it('parses seconds, suffixed clocks, and bare numbers', () => {
    expect(parseYoutubeTimestamp('42s')).toBe(42);
    expect(parseYoutubeTimestamp('1m15s')).toBe(75);
    expect(parseYoutubeTimestamp('75')).toBe(75);
    expect(parseYoutubeTimestamp('1h2m3s')).toBe(3723);
    expect(parseYoutubeTimestamp('nope')).toBeNull();
  });
});

describe('bulk URL / ID parsing', () => {
  it('accepts watch, short, shorts, embed, music, and raw IDs with timestamps', () => {
    expect(parseYoutubeClipInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s')).toEqual({
      videoId: 'dQw4w9WgXcQ',
      start: 42,
      source: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
    });
    expect(parseYoutubeClipInput('https://youtu.be/dQw4w9WgXcQ?t=1m15s')?.start).toBe(75);
    expect(parseYoutubeClipInput('https://www.youtube.com/shorts/dQw4w9WgXcQ')?.videoId).toBe('dQw4w9WgXcQ');
    expect(parseYoutubeClipInput('https://www.youtube.com/embed/dQw4w9WgXcQ?start=75')?.start).toBe(75);
    expect(parseYoutubeClipInput('https://music.youtube.com/watch?v=dQw4w9WgXcQ&t=75')?.videoId).toBe('dQw4w9WgXcQ');
    expect(parseYoutubeClipInput('dQw4w9WgXcQ')?.videoId).toBe('dQw4w9WgXcQ');
  });

  it('splits on newlines, commas, and spaces, skips duplicates, and ignores invalid lines', () => {
    const result = parseBulkClipPaste(`
      https://youtu.be/dQw4w9WgXcQ
      dQw4w9WgXcQ, definitely-not-a-youtube-url
      https://www.youtube.com/watch?v=oHg5SJYRHA0
    `);
    expect(result.clips.map((clip) => clip.videoId)).toEqual(['dQw4w9WgXcQ', 'oHg5SJYRHA0']);
    expect(result.duplicatesSkipped).toBe(1);
    expect(result.invalidIgnored).toBe(0);
  });

  it('counts a plain invalid line as one entry and still extracts multiple URLs on one line', () => {
    const invalid = parseBulkClipPaste('not a youtube link');
    expect(invalid.clips).toHaveLength(0);
    expect(invalid.invalidIgnored).toBe(1);

    const mixed = parseBulkClipPaste('https://youtu.be/dQw4w9WgXcQ https://www.youtube.com/watch?v=oHg5SJYRHA0');
    expect(mixed.clips.map((clip) => clip.videoId)).toEqual(['dQw4w9WgXcQ', 'oHg5SJYRHA0']);
    expect(mixed.invalidIgnored).toBe(0);
  });

  it('caps parsed clips at 61', () => {
    const uniqueIds = Array.from({ length: 70 }, (_, index) => `v${String(index).padStart(10, '0')}`);
    const result = parseBulkClipPaste(uniqueIds.join('\n'));
    expect(result.clips).toHaveLength(61);
    expect(result.capped).toBe(9);
  });
});

describe('playlist ID extraction', () => {
  it('reads list= from playlist and watch URLs', () => {
    expect(extractPlaylistId('https://www.youtube.com/playlist?list=PLabc1234567')).toBe('PLabc1234567');
    expect(extractPlaylistId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc1234567')).toBe('PLabc1234567');
    expect(extractPlaylistIds('https://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/playlist?list=PLxyz9876543')).toEqual(['PLxyz9876543']);
    expect(extractPlaylistId('https://example.com/playlist?list=PLabc1234567')).toBeNull();
  });
});
