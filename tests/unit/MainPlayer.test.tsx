import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MainPlayer } from '@/components/MainPlayer';
import { createEmptyClip } from '@/lib/clips';
import { usePowerHourStore } from '@/store/usePowerHourStore';

type PlayerListener = {
  onReady?: (event: { target: MockPlayer; data: number }) => void;
  onStateChange?: (event: { target: MockPlayer; data: number }) => void;
  onError?: (event: { target: MockPlayer; data: number }) => void;
};

class MockPlayer {
  currentTime = 0;
  state = 5;
  loadVideoById = vi.fn(({ startSeconds }: { videoId: string; startSeconds?: number }) => {
    this.currentTime = startSeconds || 0;
  });
  cueVideoById = vi.fn();
  playVideo = vi.fn(() => {
    this.state = 1;
    listeners.onStateChange?.({ target: this, data: 1 });
  });
  pauseVideo = vi.fn(() => {
    this.state = 2;
    listeners.onStateChange?.({ target: this, data: 2 });
  });
  seekTo = vi.fn();
  getCurrentTime = vi.fn(async () => this.currentTime);
  getPlayerState = vi.fn(() => this.state);
  getIframe = vi.fn(async () => document.createElement('iframe'));
}

let listeners: PlayerListener = {};
let mockPlayer: MockPlayer;

vi.mock('react-youtube', () => ({
  default: function MockYouTube(props: PlayerListener) {
    listeners = props;
    return <div data-testid="youtube-mock" />;
  },
}));

vi.mock('@/lib/analytics', () => ({
  logAnalyticsEvent: vi.fn(async () => undefined),
}));

vi.mock('@/lib/youtubeMeta', () => ({
  fetchYoutubeMeta: vi.fn(async () => null),
}));

vi.mock('@/lib/wakeLock', () => ({
  requestScreenWakeLock: vi.fn(async () => undefined),
  releaseScreenWakeLock: vi.fn(async () => undefined),
}));

vi.mock('@/lib/lyrics', async () => {
  const actual = await vi.importActual<typeof import('@/lib/lyrics')>('@/lib/lyrics');
  return {
    ...actual,
    fetchLyricsForTitle: vi.fn(async () => null),
  };
});

function seedClips() {
  const clips = Array.from({ length: 61 }, (_, index) => createEmptyClip(index + 1));
  clips[0] = { ...clips[0], url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', start: 10, end: 20, videoId: 'dQw4w9WgXcQ' };
  clips[1] = { ...clips[1], url: 'https://www.youtube.com/watch?v=oHg5SJYRHA0', start: 5, end: 15, videoId: 'oHg5SJYRHA0' };
  clips[2] = { ...clips[2], url: 'https://www.youtube.com/watch?v=9bZkp7q19f0', start: 0, end: 12, videoId: '9bZkp7q19f0' };
  return clips;
}

async function renderReadyPlayer() {
  const user = userEvent.setup();
  render(<MainPlayer />);
  await act(async () => {
    listeners.onReady?.({ target: mockPlayer, data: 0 });
  });
  return user;
}

describe('MainPlayer', () => {
  beforeEach(() => {
    mockPlayer = new MockPlayer();
    listeners = {};
    window.lastAdvanceTime = 0;
    usePowerHourStore.setState({
      clips: seedClips(),
      activeSlotIndex: 0,
      currentPlaybackSlotIndex: 0,
      isPlayingPowerHour: false,
      isTvMode: false,
      isFullscreen: false,
      canEdit: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts playback synchronously and switches the button to Pause', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Play' }));

    expect(mockPlayer.loadVideoById).toHaveBeenCalled();
    expect(mockPlayer.playVideo).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('pauses playback and switches the button back to Play', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await user.click(await screen.findByRole('button', { name: 'Pause' }));

    expect(mockPlayer.pauseVideo).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('pauses immediately when the power hour stops', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    mockPlayer.pauseVideo.mockClear();

    await act(async () => {
      usePowerHourStore.getState().setPlayingPowerHour(false);
    });

    await waitFor(() => {
      expect(mockPlayer.pauseVideo).toHaveBeenCalled();
    });
  });

  it('auto-advances at clip end, resets countdown, and loads the next clip', async () => {
    vi.useFakeTimers();
    render(<MainPlayer />);
    await act(async () => {
      listeners.onReady?.({ target: mockPlayer, data: 0 });
    });

    await act(async () => {
      usePowerHourStore.getState().setCurrentPlaybackSlot(0);
      usePowerHourStore.getState().setPlayingPowerHour(true);
    });
    await act(async () => {
      mockPlayer.playVideo();
    });

    mockPlayer.currentTime = 20.1;
    mockPlayer.loadVideoById.mockClear();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    expect(usePowerHourStore.getState().currentPlaybackSlotIndex).toBe(1);
    expect(mockPlayer.loadVideoById).toHaveBeenCalledWith({
      videoId: 'oHg5SJYRHA0',
      startSeconds: 5,
    });
    expect(screen.getByTestId('clip-countdown')).toHaveTextContent('10s');
  });

  it('skips and rewinds by loading the target clip synchronously', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    mockPlayer.loadVideoById.mockClear();

    await user.click(screen.getByRole('button', { name: 'Skip to next clip' }));
    expect(usePowerHourStore.getState().currentPlaybackSlotIndex).toBe(1);
    expect(mockPlayer.loadVideoById).toHaveBeenCalledWith({
      videoId: 'oHg5SJYRHA0',
      startSeconds: 5,
    });

    mockPlayer.loadVideoById.mockClear();
    await user.click(screen.getByRole('button', { name: 'Previous clip' }));
    expect(usePowerHourStore.getState().currentPlaybackSlotIndex).toBe(0);
    expect(mockPlayer.loadVideoById).toHaveBeenCalledWith({
      videoId: 'dQw4w9WgXcQ',
      startSeconds: 10,
    });
  });

  it('auto-skips unavailable videos and shows the skip toast', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    window.lastAdvanceTime = 0;
    mockPlayer.loadVideoById.mockClear();

    await act(async () => {
      listeners.onError?.({ target: mockPlayer, data: 150 });
    });

    expect(await screen.findByText(/Clip #1 unavailable — skipping/i)).toBeInTheDocument();
    expect(usePowerHourStore.getState().currentPlaybackSlotIndex).toBe(1);
    expect(mockPlayer.loadVideoById).toHaveBeenCalledWith({
      videoId: 'oHg5SJYRHA0',
      startSeconds: 5,
    });
  });

  it('opens and dismisses the AirPlay tip from close, Escape, and backdrop', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'AirPlay and TV casting help' }));
    expect(screen.getByRole('button', { name: 'Close AirPlay help' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close AirPlay help' }));
    expect(screen.queryByRole('button', { name: 'Close AirPlay help' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'AirPlay and TV casting help' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'AirPlay and TV casting help' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'AirPlay and TV casting help' }));
    await user.click(screen.getByTestId('airplay-tip-backdrop'));
    expect(screen.queryByRole('dialog', { name: 'AirPlay and TV casting help' })).not.toBeInTheDocument();
  });

  it('renders standard-view lyrics outside the overflow-hidden player card', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Show lyrics' }));

    const playerCard = screen.getByTestId('player-card');
    const videoStage = screen.getByTestId('player-video-stage');
    const lyricsPanel = await screen.findByTestId('lyrics-panel');
    const lyricsDock = screen.getByTestId('lyrics-dock');

    expect(playerCard.className).toContain('overflow-hidden');
    expect(playerCard.contains(lyricsPanel)).toBe(false);
    expect(videoStage.contains(lyricsPanel)).toBe(false);
    expect(lyricsDock.contains(lyricsPanel)).toBe(true);
    expect(playerCard.contains(screen.getByRole('button', { name: 'Play' }))).toBe(true);
    expect(playerCard.contains(screen.getByRole('button', { name: 'Show sip counter' }))).toBe(true);
  });

  it('enters TV Mode and Exit TV closes the mode and any AirPlay tip', async () => {
    const user = await renderReadyPlayer();
    await user.click(screen.getByRole('button', { name: 'Toggle TV mode' }));
    expect(screen.getByText('TV Mode')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'AirPlay and TV casting help' }));
    expect(screen.getByRole('button', { name: 'Close AirPlay help' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Exit TV' }));
    expect(screen.queryByText('TV Mode')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close AirPlay help' })).not.toBeInTheDocument();
    expect(usePowerHourStore.getState().isTvMode).toBe(false);
  });
});
