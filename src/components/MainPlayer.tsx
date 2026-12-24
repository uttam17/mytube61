'use client';

import { useEffect, useRef, useState } from 'react';
import YouTube from 'react-youtube';
import type { YouTubeEvent, YouTubePlayer } from 'react-youtube';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { extractYouTubeVideoId } from '@/lib/utils';
import { logAnalyticsEvent } from '@/lib/analytics';

export function MainPlayer() {
  const {
    clips,
    activeSlotIndex,
    isPlayingPowerHour,
    currentPlaybackSlotIndex,
    setCurrentPlaybackSlot,
    setPlayingPowerHour,
    isFullscreen,
    toggleFullscreen,
    canEdit,
  } = usePowerHourStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showDrinkScreen, setShowDrinkScreen] = useState(false);
  const lastSoughtRef = useRef(-1);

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

  const displaySlotIndex = isPlayingPowerHour ? currentPlaybackSlotIndex : activeSlotIndex;
  const currentClip = clips[displaySlotIndex];
  const videoId = extractYouTubeVideoId(currentClip.url);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (player && isPlaying) {
      interval = setInterval(async () => {
        try {
          const time = await player.getCurrentTime();
          setCurrentTime(time);

          if (isPlayingPowerHour && currentClip?.end && time >= currentClip.end) {
            if (Date.now() - (window.lastAdvanceTime || 0) > 1000) {
              window.lastAdvanceTime = Date.now();
              if (currentPlaybackSlotIndex < 60) {
                setShowDrinkScreen(true);
                setTimeout(() => {
                  setShowDrinkScreen(false);
                }, 1000);
                setCurrentPlaybackSlot(currentPlaybackSlotIndex + 1);
                void logAnalyticsEvent('power_hour_clip_advance', {
                  from_slot: currentPlaybackSlotIndex + 1,
                  to_slot: currentPlaybackSlotIndex + 2,
                });
              } else {
                setPlayingPowerHour(false);
                void logAnalyticsEvent('power_hour_complete', { clips: 61 });
              }
            }
          }
        } catch {
          // Ignore errors if player is unmounted or not ready
        }
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [player, isPlaying, isPlayingPowerHour, currentClip, currentPlaybackSlotIndex, setCurrentPlaybackSlot, setPlayingPowerHour]);

  const onReady = (event: YouTubeEvent) => {
    const targetPlayer = event.target;
    setPlayer(targetPlayer);

    if (isPlayingPowerHour && currentClip?.start !== undefined) {
      targetPlayer.seekTo(currentClip.start, true);
      targetPlayer.playVideo();
    }
  };

  const onStateChange = (event: YouTubeEvent) => {
    setIsPlaying(event.data === 1);

    if (isPlayingPowerHour) {
      if (event.data === 5 || event.data === -1) {
        event.target.playVideo();
        setTimeout(() => {
          if (event.target.getPlayerState() !== 1) {
            console.log('Autoplay likely blocked by browser');
          }
        }, 1000);
      }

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

  useEffect(() => {
    if (player && !isPlayingPowerHour && videoId) {
      try {
        player.cueVideoById({
          videoId,
          startSeconds: currentClip?.start || 0,
        });
      } catch {
        // Ignore: player might be destroyed if videoId just changed
      }
    }
  }, [displaySlotIndex, player, isPlayingPowerHour, videoId, currentClip?.start]);

  const loadedVideoIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (player && isPlayingPowerHour && videoId) {
      if (loadedVideoIdRef.current !== videoId) {
        try {
          player.loadVideoById({
            videoId,
            startSeconds: currentClip?.start || 0,
          });
          loadedVideoIdRef.current = videoId;
          lastSoughtRef.current = currentPlaybackSlotIndex;
        } catch {
          console.warn('Manual load failed, falling back to prop update');
        }
      }
    }
  }, [isPlayingPowerHour, currentPlaybackSlotIndex, player, videoId, currentClip?.start]);

  return (
    <div
      ref={containerRef}
      className={`
        flex flex-col bg-surface-dark overflow-hidden relative transition-all duration-300 h-full
        ${isFullscreen ? 'rounded-none border-none' : 'border border-surface-light rounded-md shadow-2xl'}
      `}
    >
      <div className="bg-surface border-b border-surface-light px-4 py-2 flex justify-between items-center text-[10px] md:text-xs font-mono text-text-muted">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isPlayingPowerHour ? 'bg-primary animate-pulse' : 'bg-surface-light'}`} />
          {isPlayingPowerHour ? 'POWER HOUR ACTIVE' : canEdit ? 'POWERHOUR - EDIT MODE' : 'POWERHOUR - WATCH MODE'}
        </div>
        <div className="flex items-center gap-4">
          <div>
            SLOT {displaySlotIndex + 1}/61
          </div>
          {isFullscreen && (
            <button
              onClick={toggleFullscreen}
              className="text-primary hover:text-white transition-colors"
            >
              EXIT FULLSCREEN
            </button>
          )}
        </div>
      </div>

      <div
        className="flex-1 relative bg-black flex items-center justify-center overflow-hidden cursor-pointer"
        onClick={() => {
          if (isPlayingPowerHour && player) {
            player.playVideo();
          }
        }}
      >
        {videoId ? (
          <YouTube
            videoId={player ? undefined : videoId}
            opts={{
              height: '100%',
              width: '100%',
              playerVars: {
                autoplay: 1,
                controls: 1,
                modestbranding: 1,
                rel: 0,
                fs: 0,
                playsinline: 1,
              },
            }}
            onReady={onReady}
            onStateChange={onStateChange}
            className="absolute inset-0 w-full h-full"
            iframeClassName="w-full h-full"
          />
        ) : (
          <div className="text-text-muted font-mono flex flex-col items-center gap-4">
            <div className="text-4xl opacity-20">NO SIGNAL</div>
            <div className="text-xs">{canEdit ? 'PASTE URL TO LOAD' : 'NO CLIP IN THIS SLOT'}</div>
          </div>
        )}

        {videoId && !showDrinkScreen && (
          <div className="absolute top-4 right-4 bg-surface-dark/80 backdrop-blur-sm border border-surface-light px-3 py-1 rounded text-primary font-mono text-[10px] md:text-sm z-10 pointer-events-none">
            {(currentTime || 0).toFixed(1)}s / {(currentClip?.end || 60).toFixed(1)}s
          </div>
        )}

        {showDrinkScreen && (
          <div className="absolute inset-0 bg-black z-50 flex items-center justify-center">
            <h1 className="text-7xl md:text-[12rem] font-black text-white italic tracking-widest animate-pulse">DRINK</h1>
          </div>
        )}
      </div>

      {player && <GlobalPlayerBridge player={player} />}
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
