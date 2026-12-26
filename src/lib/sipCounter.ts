export const SIP_SIZE_PRESETS = [
  { id: 'light', label: 'Light', oz: 0.5, hint: '0.5 oz' },
  { id: 'standard', label: 'Standard', oz: 1, hint: '1 oz' },
  { id: 'heavy', label: 'Heavy', oz: 1.5, hint: '1.5 oz' },
  { id: 'water', label: 'Water / NA', oz: 0, hint: 'NA' },
] as const;

export type SipSizeId = (typeof SIP_SIZE_PRESETS)[number]['id'];

export const SIP_COUNTER_STORAGE_KEY = 'mytube61.sipCounter.v1';

export const SIP_MILESTONES = [15, 30, 45, 60, 61] as const;

export interface SipCounterPrefs {
  enabled: boolean;
  sizeId: SipSizeId;
}

export interface SipCounterSnapshot {
  clipNumber: number;
  sips: number;
  ozPerSip: number;
  totalOz: number;
  beers: number;
  waterMode: boolean;
  summary: string;
  milestone: string | null;
}

const DEFAULT_PREFS: SipCounterPrefs = {
  enabled: false,
  sizeId: 'standard',
};

export function isSipSizeId(value: unknown): value is SipSizeId {
  return SIP_SIZE_PRESETS.some((preset) => preset.id === value);
}

export function sipSizeOz(sizeId: SipSizeId): number {
  const preset = SIP_SIZE_PRESETS.find((item) => item.id === sizeId);
  return preset ? preset.oz : 1;
}

export function clipNumberFromIndex(clipIndex: number): number {
  if (!Number.isFinite(clipIndex)) return 1;
  return Math.min(61, Math.max(1, Math.floor(clipIndex) + 1));
}

export function formatSipNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function sipMilestoneCallout(clipNumber: number): string | null {
  switch (clipNumber) {
    case 15:
      return '15 sips in';
    case 30:
      return 'Halfway!';
    case 45:
      return '45 sips in';
    case 60:
      return 'Power Hour Complete!';
    case 61:
      return 'MyTube61 Bonus!';
    default:
      return null;
  }
}

export function calculateSipCounter(clipIndex: number, sizeId: SipSizeId): SipCounterSnapshot {
  const clipNumber = clipNumberFromIndex(clipIndex);
  const sips = clipNumber;
  const ozPerSip = sipSizeOz(sizeId);
  const waterMode = sizeId === 'water';
  const totalOz = waterMode ? 0 : sips * ozPerSip;
  const beers = waterMode ? 0 : totalOz / 12;
  const summary = waterMode
    ? `${sips} sips · Water / NA`
    : `${sips} sips · ${formatSipNumber(beers)} beers`;

  return {
    clipNumber,
    sips,
    ozPerSip,
    totalOz,
    beers,
    waterMode,
    summary,
    milestone: sipMilestoneCallout(clipNumber),
  };
}

export function readSipCounterPrefs(): SipCounterPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(SIP_COUNTER_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SipCounterPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      sizeId: isSipSizeId(parsed.sizeId) ? parsed.sizeId : DEFAULT_PREFS.sizeId,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writeSipCounterPrefs(prefs: SipCounterPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SIP_COUNTER_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota / private-mode failures.
  }
}
