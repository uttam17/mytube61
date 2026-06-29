'use client';

import { useEffect, useRef, useState } from 'react';
import YouTube from 'react-youtube';
import type { YouTubeEvent, YouTubePlayer } from 'react-youtube';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { extractYouTubeVideoId } from '@/lib/utils';
import { Play, Pause, SkipForward, SkipBack, Maximize, Minimize } from 'lucide-react';

export function MainPlayer() {
  const { 
    clips, 
    activeSlotIndex, 
    isPlayingPowerHour,
    currentPlaybackSlotIndex,
    setCurrentPlaybackSlot,
    setPlayingPowerHour,
    isFullscreen,
    toggleFullscreen
  } = usePowerHourStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showDrinkScreen, setShowDrinkScreen] = useState(false);
  const [isFullscreenNative, setIsFullscreenNative] = useState(false);
  const lastSoughtRef = useRef(-1);

  // Handle native fullscreen for desktop
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    if (isFullscreen) {
      if (element.requestFullscreen) {
        element.requestFullscreen().catch(() => {
          // Fallback to pseudo-fullscreen (already handled by state)
        });
      } else if ((element as any).webkitRequestFullscreen) {
        (element as any).webkitRequestFullscreen();
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, [isFullscreen]);

  // Sync state if user exits native fullscreen via 'Esc' key
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNative = !!document.fullscreenElement || !!(document as any).webkitFullscreenElement;
      setIsFullscreenNative(isNative);
      
      // If user exits native fullscreen, we should also exit the store's fullscreen mode
      if (!isNative && isFullscreen) {
        // We use a small delay to avoid state loops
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

  // Determine what slot we are looking at (either the playing one or the actively edited one)
  const displaySlotIndex = isPlayingPowerHour ? currentPlaybackSlotIndex : activeSlotIndex;
  const currentClip = clips[displaySlotIndex];
  const videoId = extractYouTubeVideoId(currentClip.url);

  // Poll for current time
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (player && isPlaying) {
      interval = setInterval(async () => {
        try {
          const time = await player.getCurrentTime();
          setCurrentTime(time);
          
          // Power hour auto-advance logic
          if (isPlayingPowerHour && currentClip?.end && time >= currentClip.end) {
            // Prevent cascading skips by enforcing a 1 second cooldown between advances
            if (Date.now() - (window as any).lastAdvanceTime > 1000 || !(window as any).lastAdvanceTime) {
              (window as any).lastAdvanceTime = Date.now();
              if (currentPlaybackSlotIndex < 60) {
                setShowDrinkScreen(true);
                setTimeout(() => {
                  setShowDrinkScreen(false);
                }, 1000);
                setCurrentPlaybackSlot(currentPlaybackSlotIndex + 1);
              } else {
                setPlayingPowerHour(false);
              }
            }
          }
        } catch (error) {
          // Ignore errors if player is unmounted or not ready
        }
      }, 100); // 100ms polling for smooth updates
    }
    return () => clearInterval(interval);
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
    // 1 = playing, 2 = paused, 5 = cued, -1 = unstarted
    setIsPlaying(event.data === 1);

    // Only force playback during an active power hour session
    if (isPlayingPowerHour) {
      // If the player cues a new video, or is unstarted, force it to play
      if (event.data === 5 || event.data === -1) {
        event.target.playVideo();
        // If it's still not playing after a moment, we might need user interaction
        setTimeout(() => {
          if (event.target.getPlayerState() !== 1) {
            console.log("Autoplay likely blocked by browser");
          }
        }, 1000);
      }
      
      // When the video automatically starts playing, make sure we seek to the correct start time if we haven't yet
      if (event.data === 1) {
        const clip = clips[currentPlaybackSlotIndex];
        if (clip && lastSoughtRef.current !== currentPlaybackSlotIndex) {
          try {
            event.target.seekTo(clip.start || 0, true);
            lastSoughtRef.current = currentPlaybackSlotIndex;
          } catch (error) {
            // ignore
          }
        }
      }
    }
  };

   // When active slot changes and not playing power hour, cue video without playing
  useEffect(() => {
    if (player && !isPlayingPowerHour && videoId) {
       try {
         player.cueVideoById({
           videoId: videoId,
           startSeconds: currentClip?.start || 0,
         });
       } catch (error) {
         // Ignore: player might be destroyed if videoId just changed
       }
    }
  }, [displaySlotIndex, player, isPlayingPowerHour]);

  // Ref to track which video is currently LOADED in the player instance
  const loadedVideoIdRef = useRef<string | null>(null);

  // When power hour starts or slot changes, load via API to maintain user interaction chain
  useEffect(() => {
    if (player && isPlayingPowerHour && videoId) {
      if (loadedVideoIdRef.current !== videoId) {
        try {
          player.loadVideoById({
            videoId: videoId,
            startSeconds: currentClip?.start || 0,
          });
          loadedVideoIdRef.current = videoId;
          lastSoughtRef.current = currentPlaybackSlotIndex;
        } catch (error) {
          console.warn("Manual load failed, falling back to prop update");
        }
      }
    }
  }, [isPlayingPowerHour, currentPlaybackSlotIndex, player, videoId, clips]);

  return (
    <div 
      ref={containerRef} 
      className={`
        flex flex-col bg-surface-dark overflow-hidden relative transition-all duration-300 h-full
        ${isFullscreen ? 'rounded-none border-none' : 'border border-surface-light rounded-md shadow-2xl'}
      `}
    >
      {/* Top Header / Status Bar */}
      <div className="bg-surface border-b border-surface-light px-4 py-2 flex justify-between items-center text-[10px] md:text-xs font-mono text-text-muted">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isPlayingPowerHour ? 'bg-primary animate-pulse' : 'bg-surface-light'}`} />
          {isPlayingPowerHour ? 'POWER HOUR ACTIVE' : 'POWERHOUR - EDIT MODE'}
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

        {/* Video Container */}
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
            // We only pass videoId to the component initially or if no player instance exists.
            // Once the player is ready, we use the API to change videos.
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
            <div className="text-xs">PASTE URL TO LOAD</div>
          </div>
        )}
        
        {/* Overlay for time display */}
        {videoId && !showDrinkScreen && (
          <div className="absolute top-4 right-4 bg-surface-dark/80 backdrop-blur-sm border border-surface-light px-3 py-1 rounded text-primary font-mono text-[10px] md:text-sm z-10 pointer-events-none">
            {(currentTime || 0).toFixed(1)}s / {(currentClip?.end || 60).toFixed(1)}s
          </div>
        )}

        {/* Drink Screen Overlay */}
        {showDrinkScreen && (
          <div className="absolute inset-0 bg-black z-50 flex items-center justify-center">
            <h1 className="text-7xl md:text-[12rem] font-black text-white italic tracking-widest animate-pulse">DRINK</h1>
          </div>
        )}
      </div>
      
      {/* Expose global functions to window so ClipControlPanel can interact with player */}
      {player && (
         <GlobalPlayerBridge player={player} />
      )}
    </div>
  );
}

// A sneaky way to let other components access the player without passing props deep
function GlobalPlayerBridge({ player }: { player: YouTubePlayer }) {
  useEffect(() => {
    (window as any).__powerHourPlayer = player;
    return () => {
       (window as any).__powerHourPlayer = null;
    };
  }, [player]);
  return null;
}
