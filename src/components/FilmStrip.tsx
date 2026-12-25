'use client';

import { Reorder } from 'framer-motion';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { extractYouTubeVideoId } from '@/lib/utils';
import { cueClip, loadAndPlayClip } from '@/lib/playerCommands';
import { useRef, useEffect } from 'react';
import { SafeImage } from '@/components/SafeImage';

export function FilmStrip() {
  const { 
    clips, 
    activeSlotIndex, 
    setActiveSlot,
    isPlayingPowerHour,
    currentPlaybackSlotIndex,
    setCurrentPlaybackSlot,
    reorderClips,
    canEdit,
    unavailableSlotIndexes,
  } = usePowerHourStore();

  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logic stays mostly same, but we need to target the item inside Reorder.Group
  useEffect(() => {
    const targetIndex = isPlayingPowerHour ? currentPlaybackSlotIndex : activeSlotIndex;
    if (scrollRef.current) {
      const container = scrollRef.current.querySelector('ul') || scrollRef.current;
      const slotElement = container.children[targetIndex] as HTMLElement;
      if (slotElement) {
        const containerWidth = scrollRef.current.clientWidth;
        const scrollPosition = slotElement.offsetLeft - (containerWidth / 2) + (slotElement.clientWidth / 2);
        scrollRef.current.scrollTo({
          left: scrollPosition,
          behavior: 'smooth'
        });
      }
    }
  }, [activeSlotIndex, isPlayingPowerHour, currentPlaybackSlotIndex]);

  return (
    <div className="bg-surface-dark border-t-2 md:border-t-4 border-surface-light p-2 md:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-h-36 md:min-h-48 flex flex-col gap-1 md:gap-2 font-mono shrink-0">
      <div className="text-[10px] md:text-xs text-text-muted flex justify-between tracking-widest px-1">
        <span>SEQ. {canEdit ? <span className="hidden sm:inline">(DRAG TO REORDER)</span> : <span className="hidden sm:inline">(TAP TO JUMP)</span>}</span>
        <span>61 CLIPS / 61 MINS</span>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 overflow-x-auto pb-2 md:pb-4 items-center no-scrollbar"
      >
        <Reorder.Group 
          axis="x" 
          values={clips} 
          onReorder={canEdit ? reorderClips : () => undefined}
          className="flex gap-2 min-w-max h-full items-center"
        >
          {clips.map((clip, index) => {
            const isActive = index === activeSlotIndex && !isPlayingPowerHour;
            const isPlaying = isPlayingPowerHour && index === currentPlaybackSlotIndex;
            const videoId = extractYouTubeVideoId(clip.url);
            const hasContent = !!clip.url;
            const isUnavailable = unavailableSlotIndexes.includes(index);

            return (
              <Reorder.Item
                key={clip.id}
                value={clip}
                className="relative flex-shrink-0"
              >
                <button
                  onClick={() => {
                    setActiveSlot(index);
                    if (isPlayingPowerHour) {
                      setCurrentPlaybackSlot(index);
                      loadAndPlayClip(clips[index]);
                    } else {
                      cueClip(clips[index]);
                    }
                  }}
                  className={`
                    relative h-20 w-32 md:h-24 md:w-40 rounded border-2 transition-all overflow-hidden group box-border
                    ${isActive ? 'border-primary shadow-[0_0_10px_rgba(255,90,0,0.5)] scale-105 z-10' : ''}
                    ${isPlaying ? 'border-tertiary shadow-[0_0_15px_rgba(57,255,20,0.5)] scale-110 z-20' : ''}
                    ${!isActive && !isPlaying ? 'border-surface-light hover:border-text-muted opacity-70 hover:opacity-100' : ''}
                    ${!hasContent ? 'bg-surface border-dashed' : 'bg-black'}
                    ${isUnavailable ? 'border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.45)]' : ''}
                  `}
                >
                  {hasContent && videoId ? (
                    <div className="absolute inset-0 pointer-events-none">
                      <SafeImage
                        src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
                        alt={`Slot ${clip.slot}`}
                        sizes="160px"
                        className="object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                      />
                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black to-transparent h-8" />
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-surface-light font-bold text-xl md:text-2xl pointer-events-none">
                      {clip.slot}
                    </div>
                  )}
                  
                  {/* Slot Number Label */}
                  <div className="absolute top-1 left-1 bg-black/80 px-1 py-0.5 rounded text-[8px] md:text-[10px] text-text-main pointer-events-none">
                    {clip.slot.toString().padStart(2, '0')}
                  </div>

                  {/* Status Indicators */}
                  {isPlaying && (
                    <div className="absolute bottom-1 left-1 text-tertiary text-[8px] md:text-[10px] animate-pulse font-bold bg-black/80 px-1 rounded pointer-events-none">
                      PLAYING
                    </div>
                  )}
                  {isUnavailable && (
                    <div className="absolute bottom-1 left-1 text-red-400 text-[8px] md:text-[10px] font-bold bg-black/80 px-1 rounded pointer-events-none">
                      DEAD
                    </div>
                  )}
                  {hasContent && !isPlaying && !isUnavailable && (
                    <div className="absolute bottom-1 right-1 text-text-muted text-[8px] md:text-[10px] bg-black/80 px-1 rounded pointer-events-none">
                      {Math.round(clip.end - clip.start)}s
                    </div>
                  )}
                </button>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      </div>
    </div>
  );
}
