import { describe, expect, it } from 'vitest';
import { parseTrackForLyrics } from '@/lib/lyrics';

describe('parseTrackForLyrics', () => {
  it('parses artist-dash-title official videos', () => {
    expect(parseTrackForLyrics('a-ha - Take On Me (Official Video) [4K]')).toEqual({
      artist: 'a-ha',
      track: 'Take On Me',
    });
  });

  it('strips live and HD suffixes from music video titles', () => {
    expect(parseTrackForLyrics('Metallica - Enter Sandman Live Moscow 1991 HD')).toEqual({
      artist: 'Metallica',
      track: 'Enter Sandman',
    });
  });

  it('handles official music video parentheses and VEVO-style titles', () => {
    expect(parseTrackForLyrics("Guns N' Roses - Sweet Child O' Mine (Official Music Video)")).toEqual({
      artist: "Guns N' Roses",
      track: "Sweet Child O' Mine",
    });
    expect(parseTrackForLyrics('Michael Jackson - Billie Jean (Official Video)')).toEqual({
      artist: 'Michael Jackson',
      track: 'Billie Jean',
    });
  });

  it('falls back to the channel when the title has no artist separator', () => {
    expect(parseTrackForLyrics('Take On Me (Official Video)', 'a-ha')).toEqual({
      artist: 'a-ha',
      track: 'Take On Me',
    });
  });
});
