export interface ParsedTrack {
  artist: string;
  track: string;
}

export interface LyricsResult {
  artist: string;
  track: string;
  plainLyrics: string;
  syncedLyrics: string | null;
  instrumental: boolean;
  source: 'lrclib';
}

export interface SyncedLyricLine {
  time: number;
  text: string;
}

const STORAGE_KEY = 'mytube61.lyrics.v1';
const LRCLIB_SEARCH = 'https://lrclib.net/api/search';

const memoryCache = new Map<string, LyricsResult | null>();
const inflight = new Map<string, Promise<LyricsResult | null>>();

const TITLE_NOISE = [
  /\(\s*official(?:\s+music)?\s+video\s*\)/gi,
  /\[\s*official(?:\s+music)?\s+video\s*\]/gi,
  /\(\s*official(?:\s+audio)?\s*\)/gi,
  /\[\s*official(?:\s+audio)?\s*\]/gi,
  /\(\s*lyrics?\s*\)/gi,
  /\[\s*lyrics?\s*\]/gi,
  /\(\s*visuali[sz]er\s*\)/gi,
  /\[\s*visuali[sz]er\s*\]/gi,
  /\(\s*audio\s*\)/gi,
  /\[\s*audio\s*\]/gi,
  /\(\s*hd\s*\)/gi,
  /\[\s*hd\s*\]/gi,
  /\(\s*4k\s*\)/gi,
  /\[\s*4k\s*\]/gi,
  /\(\s*hq\s*\)/gi,
  /\[\s*hq\s*\]/gi,
  /\bofficial(?:\s+music)?\s+video\b/gi,
  /\blyric(?:s)?\s+video\b/gi,
  /\bmusic\s+video\b/gi,
  /\bhd\b/gi,
  /\b4k\b/gi,
  /\bhq\b/gi,
];

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function stripTitleNoise(value: string): string {
  let next = value;
  for (const pattern of TITLE_NOISE) {
    next = next.replace(pattern, ' ');
  }
  next = next.replace(/\blive\b.*$/i, ' ');
  next = next.replace(/[-–—|:]+$/g, ' ');
  return collapseWhitespace(next.replace(/[()[\]]+/g, ' '));
}

function splitArtistTrack(title: string): { artist: string; track: string } | null {
  const separators = [' - ', ' – ', ' — ', ' | '];
  for (const separator of separators) {
    const index = title.indexOf(separator);
    if (index > 0 && index < title.length - separator.length) {
      return {
        artist: title.slice(0, index),
        track: title.slice(index + separator.length),
      };
    }
  }
  return null;
}

export function parseTrackForLyrics(title: string, channel?: string): ParsedTrack {
  const cleanedTitle = collapseWhitespace(title || '');
  const split = splitArtistTrack(cleanedTitle);
  if (split) {
    const artist = stripTitleNoise(split.artist) || collapseWhitespace(channel || '') || 'Unknown Artist';
    const track = stripTitleNoise(split.track) || stripTitleNoise(cleanedTitle) || cleanedTitle;
    return { artist, track };
  }

  const track = stripTitleNoise(cleanedTitle) || cleanedTitle || 'Unknown Track';
  const artist = collapseWhitespace((channel || '').replace(/vevo$/i, '').replace(/official$/i, '')) || 'Unknown Artist';
  return { artist, track };
}

export function lyricsCacheKey(parsed: ParsedTrack): string {
  return `${parsed.artist.toLowerCase()}::${parsed.track.toLowerCase()}`;
}

function readStorageCache(): Record<string, LyricsResult | null> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LyricsResult | null>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorageCache(key: string, value: LyricsResult | null) {
  if (typeof window === 'undefined') return;
  try {
    const current = readStorageCache();
    current[key] = value;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore quota / private-mode failures; memory cache still helps this session.
  }
}

export function readCachedLyrics(parsed: ParsedTrack): LyricsResult | null | undefined {
  const key = lyricsCacheKey(parsed);
  if (memoryCache.has(key)) return memoryCache.get(key);
  const stored = readStorageCache();
  if (Object.prototype.hasOwnProperty.call(stored, key)) {
    memoryCache.set(key, stored[key] ?? null);
    return stored[key] ?? null;
  }
  return undefined;
}

export function writeCachedLyrics(parsed: ParsedTrack, value: LyricsResult | null): void {
  const key = lyricsCacheKey(parsed);
  memoryCache.set(key, value);
  writeStorageCache(key, value);
}

export function clearLyricsCacheForTests(): void {
  memoryCache.clear();
  inflight.clear();
}

interface LrclibHit {
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  instrumental?: boolean;
}

function scoreHit(hit: LrclibHit, parsed: ParsedTrack): number {
  const track = (hit.trackName || '').toLowerCase();
  const artist = (hit.artistName || '').toLowerCase();
  let score = 0;
  if (track === parsed.track.toLowerCase()) score += 6;
  else if (track.includes(parsed.track.toLowerCase()) || parsed.track.toLowerCase().includes(track)) score += 3;
  if (artist === parsed.artist.toLowerCase()) score += 5;
  else if (artist.includes(parsed.artist.toLowerCase()) || parsed.artist.toLowerCase().includes(artist)) score += 2;
  if (hit.syncedLyrics) score += 2;
  if (hit.plainLyrics) score += 1;
  if (hit.instrumental) score -= 2;
  return score;
}

function pickBestHit(hits: LrclibHit[], parsed: ParsedTrack): LrclibHit | null {
  const usable = hits.filter((hit) => hit.plainLyrics || hit.syncedLyrics || hit.instrumental);
  if (usable.length === 0) return null;
  return [...usable].sort((a, b) => scoreHit(b, parsed) - scoreHit(a, parsed))[0] ?? null;
}

export function parseSyncedLyrics(synced: string | null | undefined): SyncedLyricLine[] {
  if (!synced) return [];
  const lines: SyncedLyricLine[] = [];
  for (const raw of synced.split('\n')) {
    const match = raw.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
    if (!match) continue;
    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    const fraction = match[3] ? Number(match[3].padEnd(3, '0')) / 1000 : 0;
    lines.push({
      time: minutes * 60 + seconds + fraction,
      text: match[4] || '',
    });
  }
  return lines;
}

export function activeSyncedLineIndex(lines: SyncedLyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  let index = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].time <= currentTime) index = i;
    else break;
  }
  return index;
}

async function searchLrclib(parsed: ParsedTrack): Promise<LyricsResult | null> {
  const params = new URLSearchParams({
    q: `${parsed.artist} ${parsed.track}`.trim(),
    track_name: parsed.track,
    artist_name: parsed.artist,
  });
  const response = await fetch(`${LRCLIB_SEARCH}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return null;
  const payload = await response.json() as unknown;
  const hits = Array.isArray(payload) ? payload as LrclibHit[] : [];
  const best = pickBestHit(hits, parsed);
  if (!best) return null;
  const plain = (best.plainLyrics || '').trim();
  const synced = (best.syncedLyrics || '').trim() || null;
  if (!plain && !synced && !best.instrumental) return null;
  return {
    artist: best.artistName || parsed.artist,
    track: best.trackName || parsed.track,
    plainLyrics: plain || (best.instrumental ? 'Instrumental track' : ''),
    syncedLyrics: synced,
    instrumental: Boolean(best.instrumental),
    source: 'lrclib',
  };
}

export async function fetchLyricsForTitle(title: string, channel?: string): Promise<LyricsResult | null> {
  const parsed = parseTrackForLyrics(title, channel);
  const cached = readCachedLyrics(parsed);
  if (cached !== undefined) return cached;

  const key = lyricsCacheKey(parsed);
  const pending = inflight.get(key);
  if (pending) return pending;

  const request = (async () => {
    try {
      const result = await searchLrclib(parsed);
      writeCachedLyrics(parsed, result);
      return result;
    } catch {
      writeCachedLyrics(parsed, null);
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, request);
  return request;
}
