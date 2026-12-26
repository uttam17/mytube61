'use client';

import { useMemo, useSyncExternalStore } from 'react';
import {
  SIP_COUNTER_STORAGE_KEY,
  SIP_SIZE_PRESETS,
  calculateSipCounter,
  isSipSizeId,
  type SipCounterPrefs,
  type SipSizeId,
} from '@/lib/sipCounter';

interface SipCounterProps {
  clipIndex: number;
  compact?: boolean;
}

const DEFAULT_PREFS: SipCounterPrefs = { enabled: false, sizeId: 'standard' };
const listeners = new Set<() => void>();

function emitSipPrefs() {
  listeners.forEach((listener) => listener());
}

function subscribeSipPrefs(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readPrefsSnapshot(): string {
  if (typeof window === 'undefined') return JSON.stringify(DEFAULT_PREFS);
  try {
    return localStorage.getItem(SIP_COUNTER_STORAGE_KEY) || JSON.stringify(DEFAULT_PREFS);
  } catch {
    return JSON.stringify(DEFAULT_PREFS);
  }
}

function parsePrefs(raw: string): SipCounterPrefs {
  try {
    const parsed = JSON.parse(raw) as Partial<SipCounterPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      sizeId: isSipSizeId(parsed.sizeId) ? parsed.sizeId : DEFAULT_PREFS.sizeId,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(prefs: SipCounterPrefs) {
  try {
    localStorage.setItem(SIP_COUNTER_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota / private-mode failures.
  }
  emitSipPrefs();
}

export function SipCounter({ clipIndex, compact = false }: SipCounterProps) {
  const rawPrefs = useSyncExternalStore(subscribeSipPrefs, readPrefsSnapshot, () => JSON.stringify(DEFAULT_PREFS));
  const prefs = parsePrefs(rawPrefs);
  const snapshot = useMemo(() => calculateSipCounter(clipIndex, prefs.sizeId), [clipIndex, prefs.sizeId]);

  const updateEnabled = (next: boolean) => {
    writePrefs({ enabled: next, sizeId: prefs.sizeId });
  };

  const updateSize = (next: SipSizeId) => {
    writePrefs({ enabled: prefs.enabled, sizeId: next });
  };

  return (
    <div className="min-w-0" data-testid="sip-counter">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => updateEnabled(!prefs.enabled)}
          aria-pressed={prefs.enabled}
          aria-label={prefs.enabled ? 'Hide sip counter' : 'Show sip counter'}
          className={`min-h-11 px-3 rounded-xl border font-mono text-[10px] uppercase tracking-widest ${
            prefs.enabled
              ? 'border-primary text-primary bg-primary/10'
              : 'border-surface-light text-text-muted hover:text-primary hover:border-primary'
          }`}
        >
          Sips
        </button>
        {prefs.enabled && (
          <div className="min-w-0 flex-1">
            <div className="text-xs md:text-sm font-black italic text-primary truncate" data-testid="sip-counter-summary">
              {snapshot.summary}
            </div>
            {!compact && !snapshot.waterMode && (
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest">
                {snapshot.totalOz} oz · {snapshot.ozPerSip} oz sips
              </div>
            )}
          </div>
        )}
      </div>

      {prefs.enabled && (
        <div className="mt-2 flex flex-wrap gap-1.5 min-w-0" data-testid="sip-size-presets">
          {SIP_SIZE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => updateSize(preset.id)}
              aria-pressed={prefs.sizeId === preset.id}
              className={`min-h-11 px-2.5 rounded-full border text-[10px] font-mono uppercase tracking-widest ${
                prefs.sizeId === preset.id
                  ? 'border-primary text-primary'
                  : 'border-surface-light text-text-muted hover:text-text-main'
              }`}
            >
              {preset.label}
              <span className="hidden sm:inline"> · {preset.hint}</span>
            </button>
          ))}
        </div>
      )}

      {prefs.enabled && snapshot.milestone && (
        <p
          className="mt-2 text-[10px] md:text-xs font-mono uppercase tracking-widest text-secondary"
          data-testid="sip-milestone"
        >
          {snapshot.milestone}
        </p>
      )}
    </div>
  );
}
