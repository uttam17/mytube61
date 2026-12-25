'use client';

import { useState } from 'react';
import { EditorModal } from '@/components/EditorModal';
import {
  classifyClipAvailability,
  clipCheckProgress,
  populatedClipEntries,
  unavailableClipEntries,
  unavailableSlotIndexes,
  type ClipCheckEntry,
} from '@/lib/deadClipCheck';
import { fetchYoutubeMeta } from '@/lib/youtubeMeta';
import { usePowerHourStore } from '@/store/usePowerHourStore';

const CHECK_CONCURRENCY = 6;

interface EditorClipCheckProps {
  open: boolean;
  onClose: () => void;
}

export function EditorClipCheck({ open, onClose }: EditorClipCheckProps) {
  const { clips, clearSlot, setActiveSlot, setUnavailableSlotIndexes } = usePowerHourStore();
  const [entries, setEntries] = useState<ClipCheckEntry[]>([]);
  const [running, setRunning] = useState(false);

  const progress = clipCheckProgress(entries);
  const unavailable = unavailableClipEntries(entries);

  const runCheck = async () => {
    const initial = populatedClipEntries(clips);
    setEntries(initial);
    setRunning(true);

    const next = [...initial];
    let index = 0;

    async function worker() {
      while (index < initial.length) {
        const currentIndex = index;
        index += 1;
        const entry = initial[currentIndex];
        const meta = entry.videoId ? await fetchYoutubeMeta(entry.videoId) : null;
        const status = classifyClipAvailability(entry.videoId, meta);
        next[currentIndex] = {
          ...entry,
          status,
          title: meta?.title || entry.title,
        };
        setEntries([...next]);
      }
    }

    const workerCount = Math.min(CHECK_CONCURRENCY, Math.max(initial.length, 1));
    await Promise.all(Array.from({ length: initial.length === 0 ? 0 : workerCount }, () => worker()));
    setUnavailableSlotIndexes(unavailableSlotIndexes(next));
    setRunning(false);
  };

  return (
    <EditorModal title="Check clips" open={open} onClose={onClose}>
      <div className="flex flex-col gap-4 min-w-0">
        <p className="text-xs font-mono text-text-muted leading-relaxed">
          Checks every filled slot with the same noembed lookup used for titles. Unavailable, deleted, or broken clips are badged in the filmstrip.
        </p>
        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={running}
          className="min-h-11 rounded-lg bg-primary text-black font-black uppercase tracking-widest text-xs disabled:opacity-50"
        >
          {running ? `Checking ${progress.checked}/${progress.total || populatedClipEntries(clips).length}` : 'Check all clips'}
        </button>
        {entries.length > 0 && (
          <div className="text-[10px] font-mono uppercase tracking-widest text-text-muted">
            {progress.checked}/{progress.total} checked · {unavailable.length} unavailable
          </div>
        )}
        <ul className="flex flex-col gap-2">
          {unavailable.map((entry) => (
            <li key={entry.slotIndex} className="bg-surface border border-red-500/40 rounded-lg p-2 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold">Slot {String(entry.slot).padStart(2, '0')}</div>
                <div className="text-[10px] font-mono text-text-muted truncate">{entry.title || entry.videoId || 'Missing video ID'}</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSlot(entry.slotIndex);
                    onClose();
                  }}
                  className="min-h-11 px-3 rounded-lg border border-surface-light font-mono text-[10px] uppercase tracking-widest"
                >
                  Jump to Slot
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearSlot(entry.slotIndex);
                    const remaining = entries.filter((item) => item.slotIndex !== entry.slotIndex);
                    setEntries(remaining);
                    setUnavailableSlotIndexes(unavailableSlotIndexes(remaining));
                  }}
                  className="min-h-11 px-3 rounded-lg border border-red-500/50 text-red-400 font-mono text-[10px] uppercase tracking-widest"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </EditorModal>
  );
}
