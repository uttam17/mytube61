'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  activeSyncedLineIndex,
  fetchLyricsForTitle,
  parseSyncedLyrics,
  parseTrackForLyrics,
  type LyricsResult,
} from '@/lib/lyrics';

export type LyricsPanelLayout = 'overlay' | 'docked';

interface LyricsPanelProps {
  open: boolean;
  title: string;
  channel?: string;
  currentTime: number;
  onClose: () => void;
  layout?: LyricsPanelLayout;
}

export const LYRICS_DOCKED_SCROLL_CLASS = 'min-h-[160px] max-h-[260px]';

export function LyricsPanel({ open, title, channel, currentTime, onClose, layout = 'overlay' }: LyricsPanelProps) {
  const [payload, setPayload] = useState<{ key: string; result: LyricsResult | null } | null>(null);
  const parsed = useMemo(() => parseTrackForLyrics(title, channel), [title, channel]);
  const requestKey = `${title}::${channel || ''}`;
  const loading = open && payload?.key !== requestKey;
  const result = payload?.key === requestKey ? payload.result : null;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetchLyricsForTitle(title, channel).then((lyrics) => {
      if (!cancelled) {
        setPayload({ key: `${title}::${channel || ''}`, result: lyrics });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, title, channel]);

  const syncedLines = useMemo(() => parseSyncedLyrics(result?.syncedLyrics), [result?.syncedLyrics]);
  const activeIndex = activeSyncedLineIndex(syncedLines, currentTime);

  if (!open) return null;

  const docked = layout === 'docked';

  return (
    <div
      className={
        docked
          ? 'relative z-20 mx-2 mb-2 mt-2 max-w-full overflow-hidden rounded-xl border border-surface-light bg-black/90 flex flex-col min-w-0 shrink-0'
          : 'absolute inset-x-2 bottom-2 top-2 z-20 max-w-full overflow-hidden rounded-xl border border-surface-light bg-black/85 backdrop-blur-sm flex flex-col min-w-0'
      }
      data-testid="lyrics-panel"
      data-layout={layout}
      role="region"
      aria-label="Karaoke lyrics"
    >
      <div className="flex items-start justify-between gap-2 px-3 py-2 border-b border-surface-light shrink-0 min-w-0">
        <div className="min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-widest text-primary">Lyrics</p>
          <p className="text-xs font-bold truncate">{parsed.track}</p>
          <p className="text-[10px] font-mono text-text-muted truncate">{parsed.artist}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-11 w-11 shrink-0 rounded-full flex items-center justify-center text-text-main hover:text-primary"
          aria-label="Close lyrics"
        >
          <X size={18} />
        </button>
      </div>
      <div
        className={`overflow-y-auto overflow-x-hidden px-3 py-3 min-w-0 ${
          docked ? `${LYRICS_DOCKED_SCROLL_CLASS} h-[200px]` : 'flex-1'
        }`}
        data-testid="lyrics-scroll"
      >
        {loading && (
          <p className="text-xs font-mono text-text-muted uppercase tracking-widest">Looking up lyrics…</p>
        )}
        {!loading && !result && (
          <p className="text-sm text-text-muted" data-testid="lyrics-fallback">No lyrics found for this clip</p>
        )}
        {!loading && result && syncedLines.length > 0 && (
          <ol className="space-y-2">
            {syncedLines.map((line, index) => (
              <li
                key={`${line.time}-${index}`}
                className={`text-sm leading-relaxed ${index === activeIndex ? 'text-primary font-bold' : 'text-text-main'}`}
              >
                {line.text || '♪'}
              </li>
            ))}
          </ol>
        )}
        {!loading && result && syncedLines.length === 0 && (
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-text-main">
            {result.plainLyrics || 'No lyrics found for this clip'}
          </pre>
        )}
      </div>
    </div>
  );
}

interface LyricsToggleProps {
  open: boolean;
  onToggle: () => void;
}

export function LyricsToggle({ open, onToggle }: LyricsToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={open}
      aria-label={open ? 'Hide lyrics' : 'Show lyrics'}
      className={`min-h-11 px-3 rounded-xl border font-mono text-[10px] uppercase tracking-widest ${
        open
          ? 'border-primary text-primary bg-primary/10'
          : 'border-surface-light text-text-muted hover:text-primary hover:border-primary'
      }`}
    >
      Lyrics
    </button>
  );
}
