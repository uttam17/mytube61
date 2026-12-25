import { create } from 'zustand';
import { clipsForSave, createEmptyClip, normalizeClip, normalizeClips } from '@/lib/clips';

export interface Clip {
  id: string;
  slot: number;
  url: string;
  start: number;
  end: number;
  thumbnail?: string;
  videoId?: string;
  title?: string;
  channel?: string;
}

interface PowerHourState {
  clips: Clip[];
  activeSlotIndex: number;
  isPlayingPowerHour: boolean;
  currentPlaybackSlotIndex: number;
  isLibraryOpen: boolean;
  canEdit: boolean;

  setActiveSlot: (index: number) => void;
  updateClip: (index: number, clipData: Partial<Clip>) => void;
  setPlayingPowerHour: (isPlaying: boolean) => void;
  setCurrentPlaybackSlot: (index: number) => void;
  clearSlot: (index: number) => void;
  setLibraryOpen: (isOpen: boolean) => void;
  loadPowerHour: (savedClips: unknown) => void;
  setClips: (newClips: Clip[]) => void;
  reorderClips: (newClips: Clip[]) => void;
  unavailableSlotIndexes: number[];
  setUnavailableSlotIndexes: (indexes: number[]) => void;
  setCanEdit: (canEdit: boolean) => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  isTvMode: boolean;
  toggleTvMode: () => void;
  lastLocalEditAt: number;
  setLastLocalEditAt: (time: number) => void;
}

const initialClips = Array.from({ length: 61 }).map((_, i) => createEmptyClip(i + 1));

export const usePowerHourStore = create<PowerHourState>((set) => ({
  clips: initialClips,
  activeSlotIndex: 0,
  isPlayingPowerHour: false,
  currentPlaybackSlotIndex: 0,
  isLibraryOpen: false,
  isFullscreen: false,
  isTvMode: false,
  lastLocalEditAt: 0,
  canEdit: false,
  unavailableSlotIndexes: [],

  setActiveSlot: (index) => set({ activeSlotIndex: index }),

  setLastLocalEditAt: (time) => set({ lastLocalEditAt: time }),

  toggleFullscreen: () => set((state) => ({ isFullscreen: !state.isFullscreen })),

  toggleTvMode: () => set((state) => ({ isTvMode: !state.isTvMode })),

  setCanEdit: (canEdit) => set({ canEdit }),

  updateClip: (index, clipData) => set((state) => {
    if (!state.canEdit) return state;
    const newClips = [...state.clips];
    newClips[index] = normalizeClip({ ...newClips[index], ...clipData }, index + 1);
    return { clips: newClips, lastLocalEditAt: Date.now() };
  }),

  setPlayingPowerHour: (isPlaying) => set((state) => ({
    isPlayingPowerHour: isPlaying,
    isTvMode: isPlaying ? state.isTvMode : false,
  })),

  setCurrentPlaybackSlot: (index) => set({ currentPlaybackSlotIndex: index }),

  setLibraryOpen: (isOpen) => set({ isLibraryOpen: isOpen }),

  loadPowerHour: (savedClips) => set(() => {
    const fullClips = Array.from({ length: 61 }).map((_, i) => createEmptyClip(i + 1));
    const normalized = normalizeClips(savedClips);

    normalized.forEach((clip) => {
      const index = clip.slot - 1;
      if (index >= 0 && index < 61) {
        fullClips[index] = { ...fullClips[index], ...clip, slot: index + 1 };
      }
    });

    return {
      clips: fullClips,
    };
  }),

  clearSlot: (index) => set((state) => {
    if (!state.canEdit) return state;
    const newClips = [...state.clips];
    newClips[index] = {
      ...newClips[index],
      url: '',
      start: 0,
      end: 60,
      title: undefined,
      channel: undefined,
      thumbnail: undefined,
      videoId: undefined,
    };
    return { clips: newClips, lastLocalEditAt: Date.now() };
  }),

  setClips: (newClips) => set((state) => {
    if (!state.canEdit) return state;
    const fullClips = Array.from({ length: 61 }).map((_, i) => createEmptyClip(i + 1));
    newClips.forEach((clip, index) => {
      if (index >= 0 && index < 61) {
        fullClips[index] = { ...normalizeClip(clip, index + 1), slot: index + 1 };
      }
    });
    return { clips: fullClips, lastLocalEditAt: Date.now(), unavailableSlotIndexes: [] };
  }),

  setUnavailableSlotIndexes: (indexes) => set({ unavailableSlotIndexes: indexes }),

  reorderClips: (newClips) => set((state) => {
    if (!state.canEdit) return state;
    const normalizedClips = newClips.map((clip, i) => ({
      ...normalizeClip(clip, i + 1),
      slot: i + 1,
    }));
    return { clips: normalizedClips, lastLocalEditAt: Date.now() };
  }),
}));

export { clipsForSave };
