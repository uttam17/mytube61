import { compactVerifiedCatalogIndex, getVerifiedCatalogIds, getVerifiedCatalogSongs, getVerifiedSong, type VerifiedSong } from '@/lib/verifiedCatalog';

export const AI_BUILDER_DEFAULT_COUNT = 61;
export const AI_BUILDER_STARTER_PROMPTS = [
  '2000s college tailgate with hip-hop and pop-punk',
  '90s pop sing-alongs',
  '80s rock and synth anthems',
  '2010s party classics',
  'country tailgate hour',
] as const;

export type AiBuilderMode = 'gemini' | 'local';

export interface AiBuilderClip {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  start: number;
}

export interface AiBuilderResult {
  title: string;
  vibeSummary: string;
  clips: AiBuilderClip[];
  mode: AiBuilderMode;
  requestedCount: number;
}

export interface GeminiValidationSuccess {
  ok: true;
  title: string;
  vibeSummary: string;
  videoIds: string[];
  rejectedIds: string[];
}

export interface GeminiValidationFailure {
  ok: false;
  reason: string;
  rejectedIds: string[];
}

export type GeminiValidationResult = GeminiValidationSuccess | GeminiValidationFailure;

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'for', 'of', 'to', 'in', 'on', 'hour', 'power', 'playlist', 'mix', 'songs', 'song',
]);

const ERA_ALIASES: Record<string, string[]> = {
  '80s': ['80s', '1980s', '1980', 'eighties'],
  '90s': ['90s', '1990s', '1990', 'nineties'],
  '2000s': ['2000s', '2000', 'y2k'],
  '2010s': ['2010s', '2010'],
};

const GENRE_ALIASES: Record<string, string[]> = {
  'hip-hop': ['hip-hop', 'hiphop', 'hip hop', 'rap'],
  'pop-punk': ['pop-punk', 'pop punk'],
  pop: ['pop', 'sing-along', 'singalong', 'sing alongs', 'sing-alongs'],
  rock: ['rock', 'arena rock'],
  country: ['country'],
  edm: ['edm', 'festival', 'rave'],
  'rnb-soul': ['r&b', 'rnb', 'r and b', 'soul'],
  'indie-alt': ['indie', 'alt', 'alternative'],
  'party-classics': ['party classics', 'karaoke'],
  throwbacks: ['throwback', 'throwbacks'],
};

const ERA_KEYS = ['80s', '90s', '2000s', '2010s'] as const;

export function getGeminiApiKey(): string | null {
  const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim();
  return key ? key : null;
}

export function clampClipCount(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return AI_BUILDER_DEFAULT_COUNT;
  return Math.min(61, Math.max(1, Math.round(parsed)));
}

function tokenize(prompt: string): string[] {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9+\- ]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function songHaystack(song: VerifiedSong): string {
  return `${song.title} ${song.channel} ${song.categories.join(' ')} ${song.hourNames.join(' ')} ${song.hourBlurbs.join(' ')}`.toLowerCase();
}

function promptHasAlias(prompt: string, alias: string): boolean {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(prompt);
}

function requestedEras(prompt: string): string[] {
  return ERA_KEYS.filter((era) => ERA_ALIASES[era].some((alias) => promptHasAlias(prompt, alias)));
}

function requestedGenres(prompt: string): string[] {
  return Object.entries(GENRE_ALIASES)
    .filter(([, aliases]) => aliases.some((alias) => promptHasAlias(prompt, alias)))
    .map(([genre]) => genre);
}

function songMatchesGenre(song: VerifiedSong, genre: string): boolean {
  const haystack = songHaystack(song);
  if (genre === 'pop-punk') {
    return haystack.includes('pop-punk') || haystack.includes('pop punk') || song.hourNames.some((name) => /pop-punk/i.test(name));
  }
  if (genre === 'pop') {
    return song.categories.includes('pop') || /\bpop\b/.test(haystack);
  }
  if (genre === 'rock') {
    return song.categories.includes('rock') || /\brock\b/.test(haystack);
  }
  return song.categories.includes(genre) || GENRE_ALIASES[genre]?.some((alias) => haystack.includes(alias)) === true;
}

function energyScore(song: VerifiedSong): number {
  const haystack = songHaystack(song);
  let score = 0;
  if (song.categories.includes('party-classics') || song.categories.includes('pregame')) score += 3;
  if (song.categories.includes('edm') || song.categories.includes('hip-hop')) score += 2;
  if (song.categories.includes('pop') || song.categories.includes('rock')) score += 1;
  if (/\b(live|remix|night|party|dance)\b/.test(haystack)) score += 1;
  if (/\b(acoustic|ballad|slow)\b/.test(haystack)) score -= 1;
  return score;
}

export function scoreSongForPrompt(song: VerifiedSong, prompt: string): number {
  const tokens = tokenize(prompt);
  const haystack = songHaystack(song);
  const eras = requestedEras(prompt);
  const genres = requestedGenres(prompt);
  let score = 0;

  for (const token of tokens) {
    if (haystack.includes(token)) score += token.length > 4 ? 3 : 1;
  }

  for (const era of eras) {
    if (song.categories.includes(era) || song.hourNames.some((name) => name.toLowerCase().includes(era))) {
      score += 28;
    } else if (haystack.includes(era)) {
      score += 10;
    } else if (song.categories.some((category) => ERA_KEYS.includes(category as (typeof ERA_KEYS)[number]))) {
      score -= 16;
    }
  }

  for (const genre of genres) {
    if (song.categories.includes(genre) || (genre === 'pop-punk' && songMatchesGenre(song, 'pop-punk'))) {
      score += 24;
    } else if (songMatchesGenre(song, genre)) {
      score += 14;
    }
  }

  if (/\b(college|tailgate)\b/i.test(prompt)) {
    if (song.hourNames.some((name) => /college|tailgate|pregame|party/i.test(name))) score += 8;
    if (song.categories.includes('pregame') || song.categories.includes('party-classics')) score += 4;
  }

  return score;
}

function uniqueByVideoId(songs: VerifiedSong[]): VerifiedSong[] {
  const seen = new Set<string>();
  const unique: VerifiedSong[] = [];
  for (const song of songs) {
    if (seen.has(song.videoId)) continue;
    seen.add(song.videoId);
    unique.push(song);
  }
  return unique;
}

function sequenceEnergyArc(songs: VerifiedSong[]): VerifiedSong[] {
  if (songs.length <= 2) return songs;
  const ranked = [...songs].sort((a, b) => energyScore(a) - energyScore(b) || a.title.localeCompare(b.title));
  const warmupCount = Math.max(1, Math.round(ranked.length * 0.25));
  const finaleCount = Math.max(1, Math.round(ranked.length * 0.15));
  const peakCount = Math.max(0, ranked.length - warmupCount - finaleCount);
  const warmup = ranked.slice(0, warmupCount);
  const finale = ranked.slice(ranked.length - finaleCount);
  const peak = ranked.slice(warmupCount, warmupCount + peakCount).sort((a, b) => energyScore(b) - energyScore(a));
  return [...warmup, ...peak, ...finale];
}

function toClip(song: VerifiedSong): AiBuilderClip {
  return {
    videoId: song.videoId,
    title: song.title,
    channel: song.channel,
    thumbnail: song.thumbnail,
    start: song.start,
  };
}

function titleFromPrompt(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return 'MyTube61 AI Power Hour';
  const compact = trimmed.length > 48 ? `${trimmed.slice(0, 45).trim()}…` : trimmed;
  return compact.replace(/^\w/, (char) => char.toUpperCase());
}

export function curateLocalPowerHour(prompt: string, clipCount = AI_BUILDER_DEFAULT_COUNT): AiBuilderResult {
  const requestedCount = clampClipCount(clipCount);
  const catalog = getVerifiedCatalogSongs();
  const scored = catalog
    .map((song) => ({ song, score: scoreSongForPrompt(song, prompt) }))
    .sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title));

  const matched = scored.filter((item) => item.score > 0).map((item) => item.song);
  const filler = scored.filter((item) => item.score <= 0).map((item) => item.song);
  const selected = uniqueByVideoId([...matched, ...filler]).slice(0, requestedCount);
  const sequenced = sequenceEnergyArc(selected).sort((a, b) => {
    const scoreDelta = scoreSongForPrompt(b, prompt) - scoreSongForPrompt(a, prompt);
    return scoreDelta || a.title.localeCompare(b.title);
  });

  return {
    title: titleFromPrompt(prompt),
    vibeSummary: prompt.trim()
      ? `Curated ${sequenced.length} verified catalog songs for “${prompt.trim()}”, sequenced warm-up to peak to finale.`
      : `Curated ${sequenced.length} verified catalog songs with a warm-up, peak, and finale arc.`,
    clips: sequenced.map(toClip),
    mode: 'local',
    requestedCount,
  };
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Gemini response was not JSON');
  }
}

export function validateGeminiBuilderResponse(
  payload: unknown,
  allowedIds: Set<string> = getVerifiedCatalogIds(),
  clipCount = AI_BUILDER_DEFAULT_COUNT,
): GeminiValidationResult {
  const requestedCount = clampClipCount(clipCount);
  let parsed = payload;
  if (typeof payload === 'string') {
    try {
      parsed = extractJsonObject(payload);
    } catch {
      return { ok: false, reason: 'Gemini response was not valid JSON', rejectedIds: [] };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, reason: 'Gemini response was empty', rejectedIds: [] };
  }

  const record = parsed as Record<string, unknown>;
  const rawClips = Array.isArray(record.clips)
    ? record.clips
    : Array.isArray(record.videoIds)
      ? record.videoIds
      : null;

  if (!rawClips) {
    return { ok: false, reason: 'Gemini response did not include clips', rejectedIds: [] };
  }

  const rejectedIds: string[] = [];
  const videoIds: string[] = [];
  const seen = new Set<string>();

  for (const item of rawClips) {
    const videoId = typeof item === 'string'
      ? item
      : item && typeof item === 'object' && typeof (item as { videoId?: unknown }).videoId === 'string'
        ? (item as { videoId: string }).videoId
        : '';
    if (!videoId) continue;
    if (!allowedIds.has(videoId)) {
      rejectedIds.push(videoId);
      continue;
    }
    if (seen.has(videoId)) continue;
    seen.add(videoId);
    videoIds.push(videoId);
    if (videoIds.length >= requestedCount) break;
  }

  if (rejectedIds.length > 0 && videoIds.length === 0) {
    return { ok: false, reason: 'Gemini returned unknown or hallucinated video IDs', rejectedIds };
  }

  if (videoIds.length === 0) {
    return { ok: false, reason: 'Gemini returned no verified catalog IDs', rejectedIds };
  }

  return {
    ok: true,
    title: typeof record.title === 'string' && record.title.trim() ? record.title.trim() : 'Gemini Power Hour',
    vibeSummary: typeof record.vibeSummary === 'string' && record.vibeSummary.trim()
      ? record.vibeSummary.trim()
      : typeof record.summary === 'string' && record.summary.trim()
        ? record.summary.trim()
        : 'Gemini curated a verified-catalog power hour.',
    videoIds,
    rejectedIds,
  };
}

function clipsFromIds(videoIds: string[]): AiBuilderClip[] {
  return videoIds
    .map((videoId) => getVerifiedSong(videoId))
    .filter((song): song is VerifiedSong => Boolean(song))
    .map(toClip);
}

function fillFromLocal(prompt: string, existing: AiBuilderClip[], clipCount: number): AiBuilderClip[] {
  if (existing.length >= clipCount) return existing.slice(0, clipCount);
  const local = curateLocalPowerHour(prompt, 61);
  const seen = new Set(existing.map((clip) => clip.videoId));
  const filled = [...existing];
  for (const clip of local.clips) {
    if (seen.has(clip.videoId)) continue;
    filled.push(clip);
    seen.add(clip.videoId);
    if (filled.length >= clipCount) break;
  }
  return filled;
}

async function requestGeminiHour(prompt: string, clipCount: number, apiKey: string): Promise<AiBuilderResult> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  const catalogIndex = compactVerifiedCatalogIndex();
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: [
              'You curate MyTube61 power hours.',
              `Return JSON only with keys title, vibeSummary, and clips.`,
              `clips must be an array of ${clipCount} objects: {"videoId":"<11-char id>"}.`,
              'Use only video IDs from the verified catalog index below. Never invent IDs.',
              'Sequence a warm-up, peak, then finale arc. Prefer unique songs that match the vibe.',
              `User prompt: ${prompt}`,
              'Verified catalog index (videoId|title|channel|categories):',
              catalogIndex,
            ].join('\n'),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      responseMimeType: 'application/json',
    },
  };

  let lastError = 'Gemini request failed';
  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        lastError = `Gemini ${model} returned ${response.status}`;
        continue;
      }
      const payload = await response.json() as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n') || '';
      const validated = validateGeminiBuilderResponse(text, getVerifiedCatalogIds(), clipCount);
      if (!validated.ok) {
        lastError = validated.reason;
        continue;
      }
      if (validated.rejectedIds.length > 0) {
        lastError = 'Gemini returned unknown or hallucinated video IDs';
        continue;
      }
      const clips = fillFromLocal(prompt, clipsFromIds(validated.videoIds), clipCount);
      return {
        title: validated.title,
        vibeSummary: validated.vibeSummary,
        clips,
        mode: 'gemini',
        requestedCount: clipCount,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Gemini request failed';
    }
  }

  throw new Error(lastError);
}

export async function generatePowerHour(prompt: string, clipCount = AI_BUILDER_DEFAULT_COUNT): Promise<AiBuilderResult> {
  const requestedCount = clampClipCount(clipCount);
  const apiKey = getGeminiApiKey();
  if (apiKey) {
    try {
      return await requestGeminiHour(prompt, requestedCount, apiKey);
    } catch {
      const fallback = curateLocalPowerHour(prompt, requestedCount);
      return {
        ...fallback,
        vibeSummary: `${fallback.vibeSummary} Gemini was unavailable, so Local Verified Catalog mode filled this hour.`,
      };
    }
  }
  return curateLocalPowerHour(prompt, requestedCount);
}
