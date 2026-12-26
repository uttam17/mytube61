'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import YouTube from 'react-youtube';
import type { YouTubeEvent, YouTubePlayer } from 'react-youtube';
import {
  Cast,
  Maximize,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Tv,
  X,
} from 'lucide-react';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { logAnalyticsEvent } from '@/lib/analytics';
import { fetchYoutubeMeta } from '@/lib/youtubeMeta';
import {
  LAST_SLOT_INDEX,
  clipVideoId,
  findPlayableSlot,
  firstPlayableVideoId,
} from '@/lib/playback';
import { loadAndPlayClip, pausePowerHourPlayer, playPowerHourPlayer } from '@/lib/playerCommands';
import { releaseScreenWakeLock, requestScreenWakeLock } from '@/lib/wakeLock';
import { LyricsPanel, LyricsToggle } from '@/components/LyricsPanel';
import { SipCounter } from '@/components/SipCounter';

const PLAYER_ALLOW = 'autoplay; fullscreen; picture-in-picture; encrypted-media';

const STABLE_PLAYER_OPTS = {
  height: '100%',
  width: '100%',
  playerVars: {
    autoplay: 0,
    controls: 1,
    modestbranding: 1,
    rel: 0,
    fs: 1,
    playsinline: 1,
  },
};

export function MainPlayer() {
  const {
    clips,
    activeSlotIndex,
    isPlayingPowerHour,
    currentPlaybackSlotIndex,
    setActiveSlot,
    setCurrentPlaybackSlot,
    setPlayingPowerHour,
    isFullscreen,
    toggleFullscreen,
    isTvMode,
    toggleTvMode,
    canEdit,
  } = usePowerHourStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const airPlayTipRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [clock, setClock] = useState({ slot: 0, time: 0 });
  const [showDrinkScreen, setShowDrinkScreen] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [showAirPlayTip, setShowAirPlayTip] = useState(false);
  const [needsTapToStart, setNeedsTapToStart] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const lastSoughtRef = useRef(-1);
  const loadedSlotRef = useRef(-1);
  const skipLockRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasPlayingPowerHourRef = useRef(false);

  const displaySlotIndex = isPlayingPowerHour ? currentPlaybackSlotIndex : activeSlotIndex;
  const currentClip = clips[displaySlotIndex];
  const videoId = clipVideoId(currentClip);
  const bootstrapVideoId = useMemo(() => firstPlayableVideoId(clips), [clips]);
  const [persistentVideoId, setPersistentVideoId] = useState<string | null>(null);
  if (!persistentVideoId && bootstrapVideoId) {
    setPersistentVideoId(bootstrapVideoId);
  }

  const currentTime = clock.slot === displaySlotIndex ? clock.time : (currentClip?.start || 0);
  const remainingSeconds = Math.max(0, (currentClip?.end || 60) - currentTime);
  const [titleById, setTitleById] = useState<Record<string, string>>({});
  const clipTitle = currentClip?.title || (videoId ? titleById[videoId] : undefined) || (videoId ? `Clip ${displaySlotIndex + 1}` : 'Empty slot');

  const showToast = useCallback((message: string) => {
    setStatusToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 2200);
  }, []);

  const closeAirPlayTip = useCallback(() => {
    setShowAirPlayTip(false);
  }, []);

  const playSlotNow = useCallback((index: number) => {
    const clip = clips[index];
    loadedSlotRef.current = index;
    lastSoughtRef.current = index;
    setClock({ slot: index, time: clip?.start || 0 });
    loadAndPlayClip(clip);
  }, [clips]);

  const cueSlotNow = useCallback((index: number) => {
    const clip = clips[index];
    loadedSlotRef.current = index;
    lastSoughtRef.current = index;
    setClock({ slot: index, time: clip?.start || 0 });
    const playerInstance = window.__powerHourPlayer;
    const id = clipVideoId(clip);
    if (playerInstance && id) {
      try {
        playerInstance.cueVideoById({
          videoId: id,
          startSeconds: clip?.start || 0,
        });
      } catch {
        // Ignore if the player is not ready.
      }
    }
  }, [clips]);

  const jumpToSlot = useCallback((index: number) => {
    const bounded = Math.min(LAST_SLOT_INDEX, Math.max(0, index));
    setActiveSlot(bounded);
    if (isPlayingPowerHour) {
      setCurrentPlaybackSlot(bounded);
      playSlotNow(bounded);
    } else {
      cueSlotNow(bounded);
    }
  }, [cueSlotNow, isPlayingPowerHour, playSlotNow, setActiveSlot, setCurrentPlaybackSlot]);

  const stopPowerHour = useCallback(() => {
    pausePowerHourPlayer();
    setIsPlaying(false);
    setNeedsTapToStart(false);
    void releaseScreenWakeLock();
    setPlayingPowerHour(false);
  }, [setPlayingPowerHour]);

  const advanceFrom = useCallback((fromIndex: number, options?: { drink?: boolean; unavailable?: boolean }) => {
    if (Date.now() - (window.lastAdvanceTime || 0) < 700) return;
    window.lastAdvanceTime = Date.now();

    const nextPlayable = findPlayableSlot(clips, fromIndex + 1, 1);
    if (options?.unavailable) {
      showToast(`Clip #${fromIndex + 1} unavailable — skipping…`);
    }

    if (nextPlayable == null) {
      stopPowerHour();
      void logAnalyticsEvent('power_hour_complete', { clips: 61 });
      return;
    }

    if (options?.drink) {
      setShowDrinkScreen(true);
      setTimeout(() => setShowDrinkScreen(false), 1000);
    }

    setActiveSlot(nextPlayable);
    setCurrentPlaybackSlot(nextPlayable);
    playSlotNow(nextPlayable);
    void logAnalyticsEvent('power_hour_clip_advance', {
      from_slot: fromIndex + 1,
      to_slot: nextPlayable + 1,
    });
  }, [clips, playSlotNow, setActiveSlot, setCurrentPlaybackSlot, showToast, stopPowerHour]);

  const skipUnavailableClip = useCallback((slotIndex: number) => {
    if (!isPlayingPowerHour || skipLockRef.current) return;
    skipLockRef.current = true;
    advanceFrom(slotIndex, { unavailable: true });
    setTimeout(() => {
      skipLockRef.current = false;
    }, 800);
  }, [advanceFrom, isPlayingPowerHour]);

  const handleToggleTvMode = useCallback(() => {
    setShowAirPlayTip(false);
    if (isTvMode) {
      if (isFullscreen) {
        toggleFullscreen();
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
    toggleTvMode();
  }, [isFullscreen, isTvMode, toggleFullscreen, toggleTvMode]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    if (isFullscreen) {
      if (element.requestFullscreen) {
        element.requestFullscreen().catch(() => {
          // Fallback to pseudo-fullscreen already handled by state
        });
      } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
      }
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, [isFullscreen]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNative = !!document.fullscreenElement || !!document.webkitFullscreenElement;

      if (!isNative && isFullscreen) {
        setTimeout(() => {
          if (usePowerHourStore.getState().isFullscreen) {
            toggleFullscreen();
          }
        }, 100);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [isFullscreen, toggleFullscreen]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (player && isPlaying) {
      interval = setInterval(async () => {
        try {
          const time = await player.getCurrentTime();
          setClock({ slot: displaySlotIndex, time });

          if (isPlayingPowerHour && currentClip?.end && time >= currentClip.end) {
            advanceFrom(currentPlaybackSlotIndex, { drink: true });
          }
        } catch {
          // Ignore errors if player is unmounted or not ready
        }
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [player, isPlaying, isPlayingPowerHour, currentClip, currentPlaybackSlotIndex, displaySlotIndex, advanceFrom]);

  const configureIframe = useCallback(async (targetPlayer: YouTubePlayer) => {
    try {
      const iframe = await targetPlayer.getIframe();
      iframe.setAttribute('allow', PLAYER_ALLOW);
      iframe.setAttribute('allowfullscreen', 'true');
      iframe.setAttribute('playsinline', 'true');
      iframe.setAttribute('webkit-playsinline', 'true');
    } catch {
      // Ignore if the iframe is not ready yet.
    }
  }, []);

  const onReady = (event: YouTubeEvent) => {
    const targetPlayer = event.target;
    setPlayer(targetPlayer);
    void configureIframe(targetPlayer);

    if (isPlayingPowerHour && currentClip?.start !== undefined) {
      targetPlayer.seekTo(currentClip.start, true);
      targetPlayer.playVideo();
    }
  };

  const onStateChange = (event: YouTubeEvent) => {
    setIsPlaying(event.data === 1);
    if (event.data === 1) {
      setNeedsTapToStart(false);
    }

    if (isPlayingPowerHour) {
      if (event.data === 1) {
        const clip = clips[currentPlaybackSlotIndex];
        if (clip && lastSoughtRef.current !== currentPlaybackSlotIndex) {
          try {
            event.target.seekTo(clip.start || 0, true);
            lastSoughtRef.current = currentPlaybackSlotIndex;
          } catch {
            // ignore
          }
        }
      }
    }
  };

  const onError = () => {
    if (Date.now() - (window.lastAdvanceTime || 0) < 900) return;
    if (isPlayingPowerHour) {
      skipUnavailableClip(currentPlaybackSlotIndex);
      return;
    }
    showToast(`Clip #${displaySlotIndex + 1} unavailable`);
  };

  useEffect(() => {
    if (!player) return;

    if (!videoId) {
      if (isPlayingPowerHour) {
        skipUnavailableClip(displaySlotIndex);
      }
      return;
    }

    const slotChanged = loadedSlotRef.current !== displaySlotIndex;
    const stoppedPowerHour = wasPlayingPowerHourRef.current && !isPlayingPowerHour;
    wasPlayingPowerHourRef.current = isPlayingPowerHour;

    try {
      if (stoppedPowerHour) {
        player.pauseVideo();
        void releaseScreenWakeLock();
      }

      if (!slotChanged && loadedSlotRef.current !== -1) {
        return;
      }

      if (isPlayingPowerHour) {
        player.loadVideoById({
          videoId,
          startSeconds: currentClip?.start || 0,
        });
        player.playVideo();
      } else {
        player.cueVideoById({
          videoId,
          startSeconds: currentClip?.start || 0,
        });
      }
      loadedSlotRef.current = displaySlotIndex;
      lastSoughtRef.current = displaySlotIndex;
    } catch {
      console.warn('Manual load failed, keeping the existing player instance');
    }
  }, [player, isPlayingPowerHour, displaySlotIndex, videoId, currentClip?.start, skipUnavailableClip]);

  useEffect(() => {
    const shouldHoldWakeLock = isPlayingPowerHour && isPlaying;
    if (shouldHoldWakeLock) {
      void requestScreenWakeLock();
    } else {
      void releaseScreenWakeLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && usePowerHourStore.getState().isPlayingPowerHour) {
        void requestScreenWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseScreenWakeLock();
    };
  }, [isPlayingPowerHour, isPlaying]);

  useEffect(() => {
    if (!isPlayingPowerHour || isPlaying) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setNeedsTapToStart(true);
    }, 1200);
    return () => window.clearTimeout(timeout);
  }, [isPlayingPowerHour, isPlaying, currentPlaybackSlotIndex]);

  useEffect(() => {
    if (!showAirPlayTip) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAirPlayTip();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (airPlayTipRef.current && !airPlayTipRef.current.contains(event.target as Node)) {
        closeAirPlayTip();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [showAirPlayTip, closeAirPlayTip]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!videoId || currentClip?.title || titleById[videoId]) return;
    let cancelled = false;
    void fetchYoutubeMeta(videoId).then((meta) => {
      if (!cancelled && meta?.title) {
        setTitleById((current) => ({ ...current, [videoId]: meta.title }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [videoId, currentClip?.title, titleById]);

  const handlePrev = useCallback(() => {
    const previous = findPlayableSlot(clips, displaySlotIndex - 1, -1);
    if (previous == null) {
      showToast('Already at the first clip');
      return;
    }
    window.lastAdvanceTime = Date.now();
    jumpToSlot(previous);
  }, [clips, displaySlotIndex, jumpToSlot, showToast]);

  const handleNext = useCallback(() => {
    if (isPlayingPowerHour) {
      advanceFrom(displaySlotIndex);
      return;
    }
    window.lastAdvanceTime = Date.now();
    const next = findPlayableSlot(clips, displaySlotIndex + 1, 1);
    if (next == null) {
      showToast('No later clips to skip to');
      return;
    }
    jumpToSlot(next);
  }, [advanceFrom, clips, displaySlotIndex, isPlayingPowerHour, jumpToSlot, showToast]);

  const handlePlayPause = useCallback(() => {
    if (!isPlayingPowerHour) {
      const startSlot = findPlayableSlot(clips, displaySlotIndex, 1);
      if (startSlot == null) {
        showToast('Add a YouTube clip to start the power hour');
        return;
      }
      playSlotNow(startSlot);
      setActiveSlot(startSlot);
      setCurrentPlaybackSlot(startSlot);
      setPlayingPowerHour(true);
      void logAnalyticsEvent('power_hour_play_start', { slot: startSlot + 1 });
      return;
    }

    if (!player) return;
    if (isPlaying) {
      player.pauseVideo();
      setIsPlaying(false);
    } else {
      player.playVideo();
    }
  }, [clips, displaySlotIndex, isPlaying, isPlayingPowerHour, playSlotNow, player, setActiveSlot, setCurrentPlaybackSlot, setPlayingPowerHour, showToast]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (event.key === ' ' || event.code === 'Space') {
        event.preventDefault();
        handlePlayPause();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
        return;
      }
      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        handleToggleTvMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePlayPause, handlePrev, handleToggleTvMode]);

  const handleTapToStart = () => {
    playPowerHourPlayer();
    if (videoId) {
      playSlotNow(displaySlotIndex);
    }
  };

  const stageClass = isTvMode || isFullscreen
    ? 'rounded-none border-none'
    : 'border border-surface-light rounded-md shadow-2xl';
  const showStandardLyrics = lyricsOpen && !showDrinkScreen && !isTvMode;

  return (
    <div
      ref={containerRef}
      className={`flex flex-col lg:flex-row gap-2 min-w-0 min-h-0 h-full ${isTvMode || isFullscreen ? '' : 'lg:items-stretch'}`}
      data-testid="player-shell"
    >
    <div
      className={`flex flex-col bg-surface-dark overflow-hidden relative transition-all duration-300 min-h-0 min-w-0 flex-1 ${stageClass}`}
      data-testid="player-card"
    >
      {!isTvMode && (
        <div className="bg-surface border-b border-surface-light px-3 py-2 flex justify-between items-center gap-2 text-[10px] md:text-xs font-mono text-text-muted">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`w-2 h-2 rounded-full shrink-0 ${isPlayingPowerHour ? 'bg-primary animate-pulse' : 'bg-surface-light'}`} />
            <span className="truncate">
              {isPlayingPowerHour ? 'POWER HOUR ACTIVE' : canEdit ? 'POWERHOUR - EDIT MODE' : 'POWERHOUR - WATCH MODE'}
            </span>
          </div>
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <div>
              SLOT {displaySlotIndex + 1}/61
            </div>
            <button
              type="button"
              onClick={() => setShowAirPlayTip((open) => !open)}
              className="text-text-muted hover:text-primary transition-colors"
              aria-expanded={showAirPlayTip}
              aria-label="AirPlay and TV casting help"
            >
              <Cast size={14} />
            </button>
            <button
              type="button"
              onClick={handleToggleTvMode}
              className="text-text-muted hover:text-primary transition-colors"
              aria-label="Toggle TV mode"
            >
              <Tv size={14} />
            </button>
            {isFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="text-primary hover:text-white transition-colors"
              >
                EXIT FULLSCREEN
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`relative bg-black flex items-center justify-center overflow-hidden ${
          isTvMode ? 'flex-1' : 'w-full aspect-video md:flex-1 md:aspect-auto'
        }`}
        data-testid="player-video-stage"
      >
        {persistentVideoId ? (
          <YouTube
            videoId={persistentVideoId}
            opts={STABLE_PLAYER_OPTS}
            onReady={onReady}
            onStateChange={onStateChange}
            onError={onError}
            className="absolute inset-0 w-full h-full"
            iframeClassName="w-full h-full"
            title="MyTube61 power hour player"
          />
        ) : (
          <div className="text-text-muted font-mono flex flex-col items-center gap-4">
            <div className="text-4xl opacity-20">NO SIGNAL</div>
            <div className="text-xs">{canEdit ? 'PASTE URL TO LOAD' : 'NO CLIP IN THIS SLOT'}</div>
          </div>
        )}

        {!videoId && persistentVideoId && (
          <div className="absolute inset-0 bg-black/80 z-10 flex items-center justify-center text-text-muted font-mono text-xs">
            {canEdit ? 'PASTE URL TO LOAD' : 'NO CLIP IN THIS SLOT'}
          </div>
        )}

        {videoId && !showDrinkScreen && !isTvMode && (
          <div className="absolute top-3 right-3 bg-surface-dark/80 backdrop-blur-sm border border-surface-light px-3 py-1 rounded text-primary font-mono text-[10px] md:text-sm z-10 pointer-events-none">
            {currentTime.toFixed(1)}s / {(currentClip?.end || 60).toFixed(1)}s
          </div>
        )}

        {showAirPlayTip && (
          <div className="absolute inset-0 z-30 bg-black/50" data-testid="airplay-tip-backdrop">
            <div
              ref={airPlayTipRef}
              className="absolute inset-x-3 top-3 bg-black border border-surface-light rounded-xl px-3 py-3 text-[11px] font-mono text-text-muted leading-relaxed shadow-2xl"
              role="dialog"
              aria-label="AirPlay and TV casting help"
            >
              <div className="flex items-start justify-between gap-3 mb-1">
                <p className="text-text-main uppercase tracking-widest text-[10px]">AirPlay / TV</p>
                <button
                  type="button"
                  onClick={closeAirPlayTip}
                  className="h-11 w-11 -mt-2 -mr-2 rounded-full flex items-center justify-center text-text-main hover:text-primary"
                  aria-label="Close AirPlay help"
                >
                  <X size={18} />
                </button>
              </div>
              <p>
                Embedded YouTube players often cannot show the system AirPlay button. On iPhone, open Control Center,
                tap Screen Mirroring, and choose your TV. Keep this tab open. TV Mode gives a clean full-screen stage
                for the TV. If YouTube’s own controls appear, use the AirPlay icon there when it is available.
              </p>
            </div>
          </div>
        )}

        {needsTapToStart && isPlayingPowerHour && !isPlaying && !showDrinkScreen && (
          <div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
            <button
              type="button"
              onClick={handleTapToStart}
              className="min-h-14 px-6 rounded-full bg-primary text-black font-black uppercase tracking-widest text-sm"
            >
              Tap to Start Power Hour
            </button>
          </div>
        )}

        {isTvMode && (
          <LyricsPanel
            open={lyricsOpen && !showDrinkScreen}
            title={clipTitle}
            channel={currentClip?.channel}
            currentTime={currentTime}
            onClose={() => setLyricsOpen(false)}
            layout="overlay"
          />
        )}

        {showDrinkScreen && (
          <div className="absolute inset-0 bg-black z-50 flex items-center justify-center">
            <h1 className="text-7xl md:text-[12rem] font-black text-white italic tracking-widest animate-pulse">DRINK</h1>
          </div>
        )}

        {statusToast && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 bg-black/85 border border-primary/40 text-primary font-mono text-[10px] md:text-xs uppercase tracking-widest px-3 py-2 rounded-full">
            {statusToast}
          </div>
        )}
      </div>

      {isTvMode && (
        <div className="bg-black border-t border-surface-light px-4 py-3 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[10px] font-mono tracking-[0.3em] text-primary uppercase">TV Mode</div>
            <div className="text-4xl md:text-6xl font-black italic tracking-tighter text-white leading-none mt-1">
              {String(displaySlotIndex + 1).padStart(2, '0')}
              <span className="text-text-muted text-2xl"> / 61</span>
            </div>
            <div className="mt-1 text-sm font-bold text-white truncate">{clipTitle}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Countdown</div>
            <div className="text-4xl md:text-6xl font-black italic text-primary leading-none" data-testid="tv-countdown">
              {Math.ceil(remainingSeconds)}
            </div>
          </div>
        </div>
      )}

      <div className={`bg-surface-dark border-t border-surface-light px-2 py-2 md:px-4 md:py-3 ${isTvMode ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : ''}`}>
        {!isTvMode && (
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <div className="min-w-0">
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest">
                Clip {displaySlotIndex + 1} / 61
              </div>
              <div className="text-xs md:text-sm font-bold truncate">{clipTitle}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest">Left</div>
              <div className="text-lg font-black italic text-primary leading-none" data-testid="clip-countdown">{Math.ceil(remainingSeconds)}s</div>
            </div>
          </div>
        )}

        {!isTvMode && (
          <p className="hidden md:block text-center text-[10px] font-mono text-text-muted uppercase tracking-widest mb-2">
            Space play/pause · ← → skip · F TV Mode
          </p>
        )}

        <div className="flex flex-wrap items-start justify-between gap-2 mb-2 min-w-0" data-testid="player-extras">
          <SipCounter clipIndex={displaySlotIndex} compact={isTvMode} />
          <LyricsToggle open={lyricsOpen} onToggle={() => setLyricsOpen((open) => !open)} />
        </div>

        <div className="flex items-center justify-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={handlePrev}
            className="h-12 min-w-12 md:h-14 md:min-w-16 px-3 rounded-xl bg-surface border border-surface-light text-text-main hover:border-primary hover:text-primary flex items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-widest active:scale-95"
            aria-label="Previous clip"
          >
            <SkipBack size={18} />
            <span className={isTvMode ? 'hidden sm:inline' : ''}>Prev</span>
          </button>
          <button
            type="button"
            onClick={handlePlayPause}
            className="h-12 min-w-[7.5rem] md:h-14 md:min-w-36 px-4 rounded-xl bg-primary text-black font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 active:scale-95"
            aria-label={isPlayingPowerHour && isPlaying ? 'Pause' : 'Play'}
          >
            {isPlayingPowerHour && isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            {isPlayingPowerHour && isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="h-12 min-w-12 md:h-14 md:min-w-16 px-3 rounded-xl bg-surface border border-surface-light text-text-main hover:border-primary hover:text-primary flex items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-widest active:scale-95"
            aria-label="Skip to next clip"
          >
            <span className={isTvMode ? 'hidden sm:inline' : ''}>Skip</span>
            <SkipForward size={18} />
          </button>
          {isTvMode && (
            <>
              <button
                type="button"
                onClick={() => setShowAirPlayTip((open) => !open)}
                className="h-12 w-12 rounded-xl bg-surface border border-surface-light text-text-muted hover:text-primary flex items-center justify-center"
                aria-label="AirPlay and TV casting help"
              >
                <Cast size={16} />
              </button>
              <button
                type="button"
                onClick={handleToggleTvMode}
                className="h-12 px-3 rounded-xl bg-surface border border-surface-light text-text-muted hover:text-primary font-mono text-[10px] uppercase tracking-widest whitespace-nowrap"
              >
                Exit TV
              </button>
            </>
          )}
          {!isTvMode && (
            <button
              type="button"
              onClick={toggleFullscreen}
              className="hidden md:flex h-12 w-12 rounded-xl bg-surface border border-surface-light text-text-muted hover:text-primary items-center justify-center"
              aria-label="Toggle fullscreen"
            >
              <Maximize size={16} />
            </button>
          )}
        </div>
      </div>

      {player && <GlobalPlayerBridge player={player} />}
    </div>
    {showStandardLyrics && (
      <div
        className="w-full lg:w-80 shrink-0 min-w-0"
        data-testid="lyrics-dock"
      >
        <LyricsPanel
          open
          title={clipTitle}
          channel={currentClip?.channel}
          currentTime={currentTime}
          onClose={() => setLyricsOpen(false)}
          layout="docked"
        />
      </div>
    )}
    </div>
  );
}

function GlobalPlayerBridge({ player }: { player: YouTubePlayer }) {
  useEffect(() => {
    window.__powerHourPlayer = player;
    return () => {
      window.__powerHourPlayer = null;
    };
  }, [player]);
  return null;
}
