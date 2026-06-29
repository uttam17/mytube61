import { create } from 'zustand';

export interface Clip {
  id: string;
  slot: number;
  url: string;
  start: number;
  end: number;
  thumbnail?: string;
  videoId?: string;
}

interface PowerHourState {
  clips: Clip[];
  activeSlotIndex: number;
  isPlayingPowerHour: boolean;
  currentPlaybackSlotIndex: number;
  isLibraryOpen: boolean;
  
  // Actions
  setActiveSlot: (index: number) => void;
  updateClip: (index: number, clipData: Partial<Clip>) => void;
  setPlayingPowerHour: (isPlaying: boolean) => void;
  setCurrentPlaybackSlot: (index: number) => void;
  clearSlot: (index: number) => void;
  setLibraryOpen: (isOpen: boolean) => void;
  loadPowerHour: (savedClips: Clip[]) => void;
  reorderClips: (newClips: Clip[]) => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  lastLocalEditAt: number;
  setLastLocalEditAt: (time: number) => void;
}

const initialClips = Array.from({ length: 61 }).map((_, i) => ({
  id: crypto.randomUUID?.() || Math.random().toString(36).substring(7),
  slot: i + 1,
  url: '',
  start: 0,
  end: 60,
}));

export const usePowerHourStore = create<PowerHourState>((set) => ({
  clips: initialClips,
  activeSlotIndex: 0,
  isPlayingPowerHour: false,
  currentPlaybackSlotIndex: 0,
  isLibraryOpen: false,
  isFullscreen: false,
  lastLocalEditAt: 0,
  
  setActiveSlot: (index) => set({ activeSlotIndex: index }),
  
  setLastLocalEditAt: (time) => set({ lastLocalEditAt: time }),

  toggleFullscreen: () => set((state) => ({ isFullscreen: !state.isFullscreen })),
  
  updateClip: (index, clipData) => set((state) => {
    const newClips = [...state.clips];
    newClips[index] = { ...newClips[index], ...clipData };
    return { clips: newClips, lastLocalEditAt: Date.now() };
  }),
  
  setPlayingPowerHour: (isPlaying) => set({ isPlayingPowerHour: isPlaying }),
  
  setCurrentPlaybackSlot: (index) => set({ currentPlaybackSlotIndex: index }),
  
  setLibraryOpen: (isOpen) => set({ isLibraryOpen: isOpen }),
  
  loadPowerHour: (savedClips) => set((state) => {
    // Create a fresh 61-slot array
    const fullClips = Array.from({ length: 61 }).map((_, i) => ({
      id: crypto.randomUUID?.() || Math.random().toString(36).substring(7),
      slot: i + 1,
      url: '',
      start: 0,
      end: 60,
    }));

    // Fill in the saved clips at their designated slots
    savedClips.forEach((clip: any) => {
      const index = clip.slot - 1;
      if (index >= 0 && index < 61) {
        fullClips[index] = { ...fullClips[index], ...clip };
      }
    });

    return { 
      clips: fullClips,
    };
  }),

  clearSlot: (index) => set((state) => {
    const newClips = [...state.clips];
    newClips[index] = {
      ...newClips[index],
      url: '',
      start: 0,
      end: 60,
    };
    return { clips: newClips, lastLocalEditAt: Date.now() };
  }),

  reorderClips: (newClips) => set((state) => {
    // Re-assign slot numbers to maintain 1-61 sequence based on array index
    const normalizedClips = newClips.map((clip, i) => ({
      ...clip,
      slot: i + 1
    }));
    return { clips: normalizedClips };
  }),
}));
