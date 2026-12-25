export const MAX_POWER_HOUR_CLIPS = 61;

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{10,}$/;

export interface ParsedClipInput {
  videoId: string;
  start: number | null;
  source: string;
}

export interface BulkParseResult {
  clips: ParsedClipInput[];
  duplicatesSkipped: number;
  invalidIgnored: number;
  capped: number;
  playlistIds: string[];
}

export function isYoutubeVideoId(value: string | undefined | null): value is string {
  return Boolean(value && VIDEO_ID_PATTERN.test(value));
}

export function parseYoutubeTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw);

  const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!match || (!match[1] && !match[2] && !match[3])) return null;
  return (Number(match[1] || 0) * 3600) + (Number(match[2] || 0) * 60) + Number(match[3] || 0);
}

function hostnameOf(url: URL): string {
  return url.hostname.replace(/^www\./, '').toLowerCase();
}

function isYoutubeHost(host: string): boolean {
  return host === 'youtube.com'
    || host === 'm.youtube.com'
    || host === 'music.youtube.com'
    || host === 'youtu.be'
    || host === 'youtube-nocookie.com';
}

function toUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

export function extractPlaylistId(input: string): string | null {
  const url = toUrl(input);
  if (!url || !isYoutubeHost(hostnameOf(url))) return null;
  const list = url.searchParams.get('list')?.trim() || '';
  return PLAYLIST_ID_PATTERN.test(list) ? list : null;
}

export function extractPlaylistIds(text: string): string[] {
  const ids: string[] = [];
  for (const token of tokenizePaste(text)) {
    const playlistId = extractPlaylistId(token);
    if (playlistId && !ids.includes(playlistId)) ids.push(playlistId);
  }
  return ids;
}

function startFromUrl(url: URL): number | null {
  const fromQuery = parseYoutubeTimestamp(url.searchParams.get('t') || url.searchParams.get('start'));
  if (fromQuery != null) return fromQuery;

  const hash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
  if (!hash) return null;
  const params = new URLSearchParams(hash.includes('=') ? hash : `t=${hash}`);
  return parseYoutubeTimestamp(params.get('t') || params.get('start'));
}

export function parseYoutubeClipInput(raw: string): ParsedClipInput | null {
  const source = raw.trim();
  if (!source) return null;

  if (isYoutubeVideoId(source)) {
    return { videoId: source, start: null, source };
  }

  const url = toUrl(source);
  if (!url) return null;
  const host = hostnameOf(url);
  if (!isYoutubeHost(host)) return null;

  let videoId: string | null = null;
  if (host === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] || null;
  } else {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'v' || parts[0] === 'live') {
      videoId = parts[1] || null;
    } else {
      videoId = url.searchParams.get('v');
    }
  }

  if (!isYoutubeVideoId(videoId)) return null;
  return {
    videoId,
    start: startFromUrl(url),
    source,
  };
}

export function tokenizePaste(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function splitPasteLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function parseBulkClipPaste(text: string, maxClips = MAX_POWER_HOUR_CLIPS): BulkParseResult {
  const clips: ParsedClipInput[] = [];
  const seen = new Set<string>();
  const playlistIds: string[] = [];
  let duplicatesSkipped = 0;
  let invalidIgnored = 0;
  let capped = 0;

  for (const line of splitPasteLines(text)) {
    const tokens = tokenizePaste(line);
    let lineHadClipOrPlaylist = false;

    for (const token of tokens) {
      const playlistId = extractPlaylistId(token);
      if (playlistId && !playlistIds.includes(playlistId)) {
        playlistIds.push(playlistId);
      }
      if (playlistId) lineHadClipOrPlaylist = true;

      const parsed = parseYoutubeClipInput(token);
      if (!parsed) continue;

      lineHadClipOrPlaylist = true;

      if (seen.has(parsed.videoId)) {
        duplicatesSkipped += 1;
        continue;
      }

      if (clips.length >= maxClips) {
        capped += 1;
        continue;
      }

      seen.add(parsed.videoId);
      clips.push(parsed);
    }

    if (!lineHadClipOrPlaylist) {
      invalidIgnored += 1;
    }
  }

  return { clips, duplicatesSkipped, invalidIgnored, capped, playlistIds };
}

export function watchUrlForVideo(videoId: string, start?: number | null): string {
  const url = new URL('https://www.youtube.com/watch');
  url.searchParams.set('v', videoId);
  if (start && start > 0) url.searchParams.set('t', `${Math.floor(start)}s`);
  return url.toString();
}
