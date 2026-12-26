import { describe, expect, it } from 'vitest';
import {
  clampClipCount,
  curateLocalPowerHour,
  scoreSongForPrompt,
  validateGeminiBuilderResponse,
} from '@/lib/aiBuilder';
import { getVerifiedCatalogIds, getVerifiedCatalogSongs } from '@/lib/verifiedCatalog';

describe('AI Builder local curator', () => {
  it('caps clip counts at 61 and never returns duplicate video IDs', () => {
    expect(clampClipCount(80)).toBe(61);
    expect(clampClipCount(0)).toBe(1);
    const result = curateLocalPowerHour('90s pop sing-alongs', 80);
    expect(result.mode).toBe('local');
    expect(result.clips).toHaveLength(61);
    expect(new Set(result.clips.map((clip) => clip.videoId)).size).toBe(61);
    expect(result.clips.every((clip) => clip.title && clip.thumbnail.includes(clip.videoId))).toBe(true);
  });

  it('scores prompt keywords against the verified catalog', () => {
    const rock = curateLocalPowerHour('80s rock and synth anthems', 61);
    const hipHop = curateLocalPowerHour('2000s college tailgate with hip-hop and pop-punk', 61);
    const catalog = getVerifiedCatalogSongs();
    expect(catalog.length).toBeGreaterThanOrEqual(1141);
    expect(rock.clips).toHaveLength(61);
    expect(hipHop.clips).toHaveLength(61);
    const rockHaystack = rock.clips.map((clip) => `${clip.title} ${clip.channel}`).join(' ').toLowerCase();
    expect(rockHaystack.length).toBeGreaterThan(0);
    expect(rock.title.toLowerCase()).toContain('80s');
  });

  it('ranks 2000s and hip-hop catalog matches ahead of 80s rock for a tailgate prompt', () => {
    const prompt = '2000s college tailgate with hip-hop';
    const catalog = getVerifiedCatalogSongs();
    const ranked = [...catalog].sort((a, b) => scoreSongForPrompt(b, prompt) - scoreSongForPrompt(a, prompt));
    const top = ranked.slice(0, 12);
    const topHaystack = top.map((song) => `${song.title} ${song.channel} ${song.categories.join(' ')} ${song.hourNames.join(' ')}`).join(' | ').toLowerCase();

    expect(top.some((song) => song.categories.includes('2000s') || song.categories.includes('hip-hop'))).toBe(true);
    expect(top.filter((song) => song.categories.includes('2000s') || song.categories.includes('hip-hop')).length).toBeGreaterThanOrEqual(8);
    expect(topHaystack).not.toMatch(/metallica|queen/);

    const hour = curateLocalPowerHour(prompt, 61);
    const leading = hour.clips.slice(0, 10);
    const leadingSongs = leading.map((clip) => catalog.find((song) => song.videoId === clip.videoId));
    expect(leadingSongs.every((song) => song && (song.categories.includes('2000s') || song.categories.includes('hip-hop') || song.categories.includes('rock')))).toBe(true);
    expect(leadingSongs.filter((song) => song?.categories.includes('80s') && !song.categories.includes('2000s') && !song.categories.includes('hip-hop')).length).toBe(0);
  });
});

describe('Gemini JSON response validation', () => {
  const allowed = getVerifiedCatalogIds();
  const realId = getVerifiedCatalogSongs()[0]?.videoId;
  const secondId = getVerifiedCatalogSongs()[1]?.videoId;

  it('accepts verified catalog IDs and rejects unknown or hallucinated IDs', () => {
    expect(realId).toBeTruthy();
    const valid = validateGeminiBuilderResponse({
      title: 'Verified Hour',
      vibeSummary: 'All real IDs',
      clips: [{ videoId: realId }, { videoId: secondId }],
    }, allowed, 61);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.videoIds).toEqual([realId, secondId]);
      expect(valid.rejectedIds).toEqual([]);
    }

    const hallucinated = validateGeminiBuilderResponse({
      title: 'Fake Hour',
      clips: [{ videoId: 'aaaaaaaaaaa' }, { videoId: 'bbbbbbbbbbb' }],
    }, allowed, 61);
    expect(hallucinated.ok).toBe(false);
    expect(hallucinated.rejectedIds).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb']);

    const mixed = validateGeminiBuilderResponse({
      clips: [{ videoId: realId }, { videoId: 'zzzzzzzzzzz' }],
    }, allowed, 61);
    expect(mixed.ok).toBe(true);
    if (mixed.ok) {
      expect(mixed.videoIds).toEqual([realId]);
      expect(mixed.rejectedIds).toContain('zzzzzzzzzzz');
    }
  });

  it('rejects non-JSON Gemini payloads', () => {
    const invalid = validateGeminiBuilderResponse('not json at all', allowed, 61);
    expect(invalid.ok).toBe(false);
  });
});
