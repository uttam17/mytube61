import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LYRICS_DOCKED_SCROLL_CLASS, LyricsPanel } from '@/components/LyricsPanel';

vi.mock('@/lib/lyrics', async () => {
  const actual = await vi.importActual<typeof import('@/lib/lyrics')>('@/lib/lyrics');
  return {
    ...actual,
    fetchLyricsForTitle: vi.fn(async () => ({
      artist: 'a-ha',
      track: 'Take On Me',
      plainLyrics: Array.from({ length: 12 }, (_, index) => `Line ${index + 1}`).join('\n'),
      syncedLyrics: null,
      instrumental: false,
      source: 'lrclib' as const,
    })),
  };
});

afterEach(() => {
  cleanup();
});

describe('Lyrics panel layout', () => {
  it('gives the docked standard-view lyrics body a guaranteed readable height', async () => {
    render(
      <LyricsPanel
        open
        title="a-ha - Take On Me (Official Video) [4K]"
        channel="a-ha"
        currentTime={0}
        onClose={() => undefined}
        layout="docked"
      />,
    );

    const panel = await screen.findByTestId('lyrics-panel');
    const scroll = screen.getByTestId('lyrics-scroll');
    expect(panel).toHaveAttribute('data-layout', 'docked');
    expect(scroll.className).toContain('min-h-[160px]');
    expect(scroll.className).toContain('max-h-[260px]');
    expect(LYRICS_DOCKED_SCROLL_CLASS).toContain('min-h-[160px]');
    expect(scroll.className).not.toContain('flex-1');
  });

  it('keeps TV Mode lyrics as a full overlay without the docked min-height clamp', async () => {
    render(
      <LyricsPanel
        open
        title="a-ha - Take On Me (Official Video) [4K]"
        channel="a-ha"
        currentTime={0}
        onClose={() => undefined}
        layout="overlay"
      />,
    );

    const panel = await screen.findByTestId('lyrics-panel');
    const scroll = screen.getByTestId('lyrics-scroll');
    expect(panel).toHaveAttribute('data-layout', 'overlay');
    expect(panel.className).toContain('absolute');
    expect(scroll.className).toContain('flex-1');
    expect(scroll.className).not.toContain('min-h-[160px]');
  });
});
