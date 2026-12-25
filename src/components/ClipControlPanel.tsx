'use client';

import { useEffect, useRef } from 'react';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { logAnalyticsEvent } from '@/lib/analytics';
import { extractYouTubeVideoId, formatTime } from '@/lib/utils';
import { fetchYoutubeMeta } from '@/lib/youtubeMeta';
import { loadAndPlayClip, pausePowerHourPlayer } from '@/lib/playerCommands';
import { findPlayableSlot } from '@/lib/playback';
import { Play, Square, Scissors, Timer, Trash2, Maximize } from 'lucide-react';

export function ClipControlPanel() {
  const {
    clips,
    activeSlotIndex,
    updateClip,
    isPlayingPowerHour,
    setPlayingPowerHour,
    setCurrentPlaybackSlot,
    clearSlot,
    toggleFullscreen,
    canEdit,
  } = usePowerHourStore();

  const currentClip = clips[activeSlotIndex];
  const metaRequestRef = useRef(0);

  const getPlayer = () => window.__powerHourPlayer;

  const handleSetStart = async () => {
    if (!canEdit) return;
    const player = getPlayer();
    if (player) {
      try {
        const time = await player.getCurrentTime();
        updateClip(activeSlotIndex, { start: time, end: time + 60 });
      } catch {
        // Ignore if player is busy or unmounted
      }
    }
  };

  const handleSetEnd = async () => {
    if (!canEdit) return;
    const player = getPlayer();
    if (player) {
      try {
        const time = await player.getCurrentTime();
        updateClip(activeSlotIndex, { end: time });
      } catch {
        // Ignore if player is busy or unmounted
      }
    }
  };

  const handlePlusOneMinute = () => {
    if (!canEdit) return;
    if (currentClip.start !== undefined) {
      updateClip(activeSlotIndex, { end: currentClip.start + 60 });
    }
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    updateClip(activeSlotIndex, {
      url: e.target.value,
      start: 0,
      end: 60,
      title: undefined,
      channel: undefined,
    });
  };

  useEffect(() => {
    if (!canEdit) return;
    const videoId = extractYouTubeVideoId(currentClip.url);
    if (!videoId || currentClip.title) return;

    const requestId = ++metaRequestRef.current;
    const timeout = window.setTimeout(() => {
      void fetchYoutubeMeta(videoId).then((meta) => {
        if (!meta || requestId !== metaRequestRef.current) return;
        const latest = usePowerHourStore.getState().clips[activeSlotIndex];
        if (extractYouTubeVideoId(latest?.url) !== videoId) return;
        updateClip(activeSlotIndex, {
          title: meta.title,
          channel: meta.channel || undefined,
          videoId,
        });
      });
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [activeSlotIndex, canEdit, currentClip.title, currentClip.url, updateClip]);

  const togglePlayback = () => {
    if (isPlayingPowerHour) {
      pausePowerHourPlayer();
      setPlayingPowerHour(false);
    } else {
      const startSlot = findPlayableSlot(clips, activeSlotIndex, 1) ?? activeSlotIndex;
      loadAndPlayClip(clips[startSlot]);
      setCurrentPlaybackSlot(startSlot);
      setPlayingPowerHour(true);
      void logAnalyticsEvent('power_hour_play_start', { slot: startSlot + 1 });
    }
  };

  return (
    <div className="bg-surface-dark border-t border-b border-surface-light p-2 md:p-4 flex flex-col md:flex-row gap-3 md:gap-6 items-center justify-between font-mono text-sm">
      <div className={`flex-1 flex-col gap-2 w-full ${canEdit ? 'flex' : 'hidden md:flex'}`}>
        <div className="text-text-muted text-[10px] md:text-xs tracking-widest uppercase">POWERHOUR // SLOT {activeSlotIndex + 1}</div>
        <div className="flex bg-surface border border-surface-light rounded overflow-hidden shadow-inner">
          <input
            type="text"
            placeholder={canEdit ? 'PASTE YOUTUBE URL...' : 'WATCHING THIS SESSION'}
            value={currentClip.url}
            onChange={handleUrlChange}
            readOnly={!canEdit}
            className="bg-transparent w-full px-3 py-2 text-text-main outline-none focus:border-primary border border-transparent transition-colors text-xs md:text-sm"
          />
          {canEdit && (
            <button
              onClick={() => clearSlot(activeSlotIndex)}
              className="px-3 hover:bg-surface-light text-text-muted hover:text-red-500 transition-colors"
              title="Clear Slot"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 md:gap-4 bg-surface p-2 rounded-lg border border-surface-light shadow-inner w-full md:w-auto justify-around md:justify-start">
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={handleSetStart}
              className="w-14 h-10 md:w-16 md:h-12 bg-surface-dark border-b-4 border-secondary hover:brightness-125 rounded flex items-center justify-center active:scale-95 transition-all shadow-md"
            >
              <Scissors size={16} className="text-secondary" />
            </button>
            <div className="text-[9px] md:text-[10px] text-text-muted flex flex-col items-center leading-none">
              <span>START CLIP</span>
              <span className="text-secondary font-bold">{formatTime(currentClip.start || 0)}</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              onClick={handleSetEnd}
              className="w-14 h-10 md:w-16 md:h-12 bg-surface-dark border-b-4 border-secondary hover:brightness-125 rounded flex items-center justify-center active:scale-95 transition-all shadow-md"
            >
              <Timer size={16} className="text-secondary" />
            </button>
            <div className="text-[9px] md:text-[10px] text-text-muted flex flex-col items-center leading-none">
              <span>END CLIP</span>
              <span className="text-secondary font-bold">{formatTime(currentClip.end || 60)}</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              onClick={handlePlusOneMinute}
              className="w-14 h-10 md:w-16 md:h-12 bg-surface-dark border-b-4 border-tertiary hover:brightness-125 rounded flex items-center justify-center active:scale-95 transition-all shadow-md text-tertiary font-bold text-xs"
            >
              +60s
            </button>
            <div className="text-[9px] md:text-[10px] text-text-muted flex flex-col items-center leading-none">
              <span>DURATION</span>
              <span className="text-tertiary font-bold">1 MIN</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-row md:flex-col gap-2 w-full md:w-48 lg:w-52 shrink-0">
        <button
          onClick={togglePlayback}
          className={`h-12 md:h-16 flex-1 md:w-full rounded-lg font-bold tracking-widest items-center justify-center gap-2 transition-all active:scale-95 shadow-[0_0_15px_rgba(0,0,0,0.5)] text-xs md:text-sm ${
            isPlayingPowerHour
              ? 'flex bg-surface border border-red-500 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.2)]'
              : 'hidden md:flex bg-primary text-black hover:bg-primary-hover shadow-[0_0_20px_rgba(255,90,0,0.2)]'
          }`}
        >
          {isPlayingPowerHour ? (
            <>
              <Square fill="currentColor" size={16} className="md:w-5 md:h-5" />
              STOP
            </>
          ) : (
            <>
              <Play fill="currentColor" size={16} className="md:w-5 md:h-5" />
              PLAY
            </>
          )}
        </button>

        <button
          onClick={toggleFullscreen}
          className="h-12 md:h-16 flex-1 md:w-full bg-surface-light border border-surface-light hover:border-primary text-text-main hover:text-primary rounded-lg font-bold tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-[0_0_15px_rgba(0,0,0,0.5)] uppercase text-[10px] md:text-xs"
        >
          <Maximize size={16} className="md:w-5 md:h-5" />
          <span>FULLSCREEN</span>
        </button>
      </div>
    </div>
  );
}
