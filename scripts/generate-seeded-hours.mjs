#!/usr/bin/env node
/**
 * Harvest candidate YouTube IDs from public MT60 playlists, verify every ID
 * live against YouTube oEmbed + noembed + mqdefault thumbnails, then write
 * the curated MyTube61 seeded catalog.
 *
 * Usage: node scripts/generate-seeded-hours.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_JSON = resolve(ROOT, 'src/data/seededHours.json');
const VERIFY_CACHE = resolve(ROOT, '.cache/verified-youtube.json');
const MT60 = 'https://api-2.mytube60.com';
const CONCURRENCY = 8;
const CLIP_COUNT = 61;

const HOUR_SPECS = [
  { id: 'seed-80s-anthems', name: '80s Anthems', categories: ['80s', 'throwbacks', 'party-classics'], terms: ['80s hits', '80s music', 'mtv 80s'], nameMatch: /80s|80's|mtv/i, blurb: 'Neon synths, arena rock, and MTV staples for a full 80s hour.' },
  { id: 'seed-80s-vs-90s', name: '80s vs 90s', categories: ['80s', '90s', 'throwbacks'], terms: ['80s vs 90s', '80s 90s'], nameMatch: /80|90/i, blurb: 'A decade showdown: cassette-era hooks against 90s radio gold.' },
  { id: 'seed-90s-hits', name: '90s Hits', categories: ['90s', 'pop', 'throwbacks'], terms: ['90s hits', '90s pop', '90s music'], nameMatch: /90s|90's/i, blurb: 'TRL-era pop, dance, and radio smashes from the 1990s.' },
  { id: 'seed-90s-hip-hop', name: '90s Hip-Hop', categories: ['90s', 'hip-hop'], terms: ['90s hip hop', '90s rap'], nameMatch: /90|rap|hip.?hop/i, blurb: 'Golden-age rap videos built for a loud 90s hip-hop hour.' },
  { id: 'seed-90s-alternative', name: '90s Alternative', categories: ['90s', 'rock', 'indie-alt'], terms: ['90s alternative', 'grunge', '90s rock'], nameMatch: /90|grunge|alt|rock/i, blurb: 'Grunge, alt-rock, and college-radio favorites from the 90s.' },
  { id: 'seed-90s-rnb', name: '90s R&B Slow Jams', categories: ['90s', 'rnb-soul'], terms: ['90s rnb', '90s r&b', 'slow jam'], nameMatch: /rnb|r&b|soul|slow jam|90/i, blurb: 'Smooth 90s R&B and slow-jam videos for a late-night hour.' },
  { id: 'seed-2000s-pop', name: '2000s Pop', categories: ['2000s', 'pop'], terms: ['2000s pop', 'y2k pop', '2000s hits'], nameMatch: /2000|00s|y2k|pop/i, blurb: 'Y2K pop videos, boy bands, and TRL leftovers that still slap.' },
  { id: 'seed-2000s-hip-hop', name: '2000s Hip-Hop', categories: ['2000s', 'hip-hop'], terms: ['2000s hip hop', '2000s rap', 'crunk'], nameMatch: /2000|00s|rap|hip.?hop|crunk/i, blurb: 'Club rap, crunk, and 2000s hip-hop videos for a packed room.' },
  { id: 'seed-2000s-rock', name: '2000s Rock', categories: ['2000s', 'rock'], terms: ['2000s rock', 'nu metal', '2000s alternative'], nameMatch: /2000|00s|rock|metal|punk/i, blurb: 'Garage revivals, nu-metal, and 2000s rock radio staples.' },
  { id: 'seed-2010s-pop', name: '2010s Pop', categories: ['2010s', 'pop'], terms: ['2010s pop', '2010s hits'], nameMatch: /2010|10s|pop/i, blurb: 'Streaming-era pop smashes from the 2010s.' },
  { id: 'seed-2010s-hip-hop', name: '2010s Hip-Hop', categories: ['2010s', 'hip-hop'], terms: ['2010s hip hop', '2010s rap'], nameMatch: /2010|10s|rap|hip.?hop/i, blurb: '2010s rap videos from festival stages to late-night aux cords.' },
  { id: 'seed-2010s-edm', name: '2010s Festival EDM', categories: ['2010s', 'edm'], terms: ['edm', 'festival edm', '2010s edm'], nameMatch: /edm|festival|dance|electro/i, blurb: 'Festival drops, mainstage edits, and 2010s dance-floor energy.' },
  { id: 'seed-hip-hop-classics', name: 'Hip-Hop Classics', categories: ['hip-hop', 'party-classics'], terms: ['hip hop', 'rap', 'hip hop classics'], nameMatch: /rap|hip.?hop|hop/i, blurb: 'Cross-decade hip-hop videos that always wake up a party.' },
  { id: 'seed-pop-bangers', name: 'Pop Bangers', categories: ['pop', 'party-classics'], terms: ['pop hits', 'top 40', 'pop music'], nameMatch: /pop|hits|top 40/i, blurb: 'Singalong pop videos with choruses the whole room knows.' },
  { id: 'seed-rock-pop-punk', name: 'Rock & Pop-Punk', categories: ['rock'], terms: ['rock', 'pop punk', 'punk'], nameMatch: /rock|punk|metal/i, blurb: 'Power chords, pop-punk hooks, and shout-along rock videos.' },
  { id: 'seed-country-tailgate', name: 'Country Tailgate', categories: ['country'], terms: ['country hits', 'country music', 'tailgate country'], nameMatch: /country|tailgate/i, blurb: 'Country radio hits and tailgate singalongs for a full hour.' },
  { id: 'seed-edm-rave', name: 'EDM Rave Hour', categories: ['edm', 'party-classics'], terms: ['edm', 'rave', 'dance'], nameMatch: /rave|edm|dance|electro/i, blurb: 'Rave classics and dance videos that keep the lights moving.' },
  { id: 'seed-indie-alt', name: 'Indie / Alt Hour', categories: ['indie-alt', 'rock'], terms: ['indie rock', 'indie music', 'alternative'], nameMatch: /indie|alt/i, blurb: 'Indie and alt videos for a cooler, guitar-heavy hour.' },
  { id: 'seed-rnb-soul', name: 'R&B / Soul Hour', categories: ['rnb-soul'], terms: ['rnb', 'r&b', 'soul'], nameMatch: /rnb|r&b|soul/i, blurb: 'R&B and soul videos spanning slow grooves and dance floors.' },
  { id: 'seed-party-classics', name: 'Party Classics', categories: ['party-classics', 'pregame'], terms: ['party hour', 'party music', 'party classics'], nameMatch: /party|classic/i, blurb: 'The songs people expect when someone yells “power hour.”' },
  { id: 'seed-pregame', name: 'Pregame Warm-Up', categories: ['pregame', 'party-classics'], terms: ['pregame', 'turn up', 'party'], nameMatch: /pregame|party|turn/i, blurb: 'High-energy videos to start the night before anyone leaves.' },
  { id: 'seed-throwbacks', name: 'Throwback Mix', categories: ['throwbacks', 'party-classics'], terms: ['throwback hits', 'throwbacks', 'old school music'], nameMatch: /throwback|old school|80|90|2000/i, blurb: 'A mixed-decade throwback hour of videos everyone forgot they loved.' },
  { id: 'seed-one-hit-wonders', name: 'One-Hit Wonders', categories: ['throwbacks', 'pop'], terms: ['one hit wonder', 'one hit wonders'], nameMatch: /one hit|wonder|90|2000/i, blurb: 'The videos that owned one summer and never left the group chat.' },
  { id: 'seed-karaoke-night', name: 'Karaoke Night', categories: ['party-classics', 'pop'], terms: ['karaoke', 'sing along', 'karaoke hits'], nameMatch: /karaoke|sing|party|pop/i, blurb: 'Karaoke staples with choruses built for a microphone and a crowd.' },
  { id: 'seed-summer-bbq', name: 'Summer BBQ', categories: ['party-classics', 'country', 'pop'], terms: ['summer hits', 'summer music', 'bbq'], nameMatch: /summer|bbq|party/i, blurb: 'Warm-weather videos for cookouts, coolers, and backyard speakers.' },
  { id: 'seed-college-party', name: 'College House Party', categories: ['party-classics', 'pregame', 'hip-hop'], terms: ['college party', 'house party', 'frat party'], nameMatch: /college|party|frat|house/i, blurb: 'House-party videos that survive cheap speakers and a packed kitchen.' },
  { id: 'seed-late-night-drive', name: 'Late Night Drive', categories: ['rnb-soul', 'indie-alt', 'pop'], terms: ['night drive', 'chill music', 'rnb'], nameMatch: /night|chill|rnb|drive/i, blurb: 'Night-drive videos with hooks that still work at lower volume.' },
  { id: 'seed-girl-power', name: 'Girl Power Pop', categories: ['pop', '90s', '2000s'], terms: ['girl power', 'female pop', 'diva pop'], nameMatch: /girl|diva|female|pop|beyonce|spice/i, blurb: 'Pop and R&B videos led by the voices that owned the radio.' },
  { id: 'seed-2000s-throwback-party', name: '2000s Throwback Party', categories: ['2000s', 'throwbacks', 'party-classics'], terms: ['2000s party', '2000s throwback', 'y2k'], nameMatch: /2000|00s|y2k|party/i, blurb: 'A 2000s party hour of club videos, pop-punk, and ringtone rap.' },
  { id: 'seed-90s-party', name: '90s Party Hour', categories: ['90s', 'party-classics'], terms: ['90s party', '90s dance', '90s hits'], nameMatch: /90|party|dance/i, blurb: '90s dance, hip-hop, and pop videos for a throwback party hour.' },
  { id: 'seed-2010s-party', name: '2010s Party Hour', categories: ['2010s', 'party-classics', 'pop'], terms: ['2010s party', '2010s hits'], nameMatch: /2010|10s|party/i, blurb: '2010s party videos from festival pop to club rap.' },
  { id: 'seed-workout-pump', name: 'Workout Pump-Up', categories: ['edm', 'hip-hop', 'rock'], terms: ['workout', 'gym', 'pump up'], nameMatch: /workout|gym|pump|edm|rap|rock/i, blurb: 'High-BPM videos for a no-skip workout or pregame circuit.' },
];

const NON_MUSIC = /\b(trailer|gameplay|walkthrough|intro|episode|minecraft|fortnite|outlast|movie|scene|teaser|reaction|podcast|soundtrack|scenes in movies)\b/i;
const MUSIC_HINT = /\b(official|video|audio|lyrics?|hd|remaster|live|ft\.?|feat\.?|music)\b| - /i;

const THEME_HINTS = {
  'seed-80s-anthems': /80|sting|madonna|prince|journey|bon jovi|a-ha|toto|queen|michael jackson|whitney|cyndi|duran|phil collins|bruce|genesis|u2|police/i,
  'seed-90s-hits': /90|spice|britney|backstreet|nsync|madonna|tlc|nirvana|oasis|smash|wannabe|baby one more/i,
  'seed-90s-hip-hop': /rap|hip|tupac|biggie|dre|snoop|nas|wu-tang|lauryn|missy|jay-z|notorious|2pac|ice cube/i,
  'seed-2000s-pop': /britney|christina|beyonce|pink|avril|justin|shakira|rihanna|nelly|2000|yeah/i,
  'seed-2010s-pop': /taylor|katy|lady gaga|bruno|adele|rihanna|justin|weeknd|dua|2010/i,
  'seed-country-tailgate': /country|keith|carrie|luke|blake|florida|georgia|toby|tim mcgraw|johnny cash|dolly/i,
  'seed-edm-rave': /dj|edm|calvin|avicii|david guetta|deadmau|skrillex|tiesto|swedish|dance/i,
  'seed-hip-hop-classics': /rap|hip|jay|kanye|drake|eminem|nas|outkast|missy|ludacris/i,
};

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

async function fetchJson(url, attempt = 1) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    if (attempt < 4 && (response.status === 429 || response.status >= 500)) {
      await sleep(400 * attempt);
      return fetchJson(url, attempt + 1);
    }
    throw new Error(`${url} -> ${response.status}`);
  }
  return response.json();
}

async function searchMt60(term, size = 12) {
  const params = new URLSearchParams({ from: '0', size: String(size) });
  if (term) params.set('term', term);
  else params.set('sort', 'mostPopular');
  const data = await fetchJson(`${MT60}/search?${params}`);
  return Array.isArray(data.items) ? data.items : [];
}

async function getMt60Hour(id) {
  return fetchJson(`${MT60}/powerhour/${encodeURIComponent(id)}`);
}

async function verifyVideo(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  const noembedUrl = `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`;
  const thumbUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

  let title = '';
  let channel = '';

  try {
    const oembed = await fetch(oembedUrl);
    if (oembed.ok) {
      const data = await oembed.json();
      if (typeof data.title === 'string') title = data.title.trim();
      if (typeof data.author_name === 'string') channel = data.author_name.trim();
    }
  } catch {
    // Fall through to noembed.
  }

  if (!title) {
    try {
      const noembed = await fetch(noembedUrl);
      if (noembed.ok) {
        const data = await noembed.json();
        if (!data.error && typeof data.title === 'string') title = data.title.trim();
        if (typeof data.author_name === 'string') channel = data.author_name.trim();
      }
    } catch {
      return null;
    }
  }

  if (!title) return null;

  try {
    const thumb = await fetch(thumbUrl, { method: 'HEAD' });
    if (!thumb.ok) return null;
    const type = thumb.headers.get('content-type') || '';
    if (type && !type.includes('image')) return null;
  } catch {
    return null;
  }

  return {
    videoId,
    title,
    channel: channel || 'YouTube',
    thumbnail: thumbUrl,
    url: watchUrl,
  };
}

async function mapPool(items, worker, concurrency = CONCURRENCY) {
  const results = new Array(items.length);
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => run()));
  return results;
}

function looksLikeMusic(meta) {
  const haystack = `${meta.title} ${meta.channel}`;
  if (NON_MUSIC.test(haystack)) return false;
  return MUSIC_HINT.test(haystack) || haystack.includes(' - ');
}

function hourNameMatches(spec, name) {
  if (!spec.nameMatch) return true;
  return spec.nameMatch.test(name || '');
}

function uniqueIds(ids) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (!id || typeof id !== 'string' || id.length !== 11 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function takeClips(pool, verified, count, usedInHour) {
  const clips = [];
  for (const videoId of pool) {
    if (clips.length >= count) break;
    if (usedInHour.has(videoId)) continue;
    const meta = verified.get(videoId);
    if (!meta) continue;
    usedInHour.add(videoId);
    clips.push(meta);
  }
  return clips;
}

async function harvestCandidates() {
  const byHour = new Map(HOUR_SPECS.map((spec) => [spec.id, []]));
  const global = [];

  const popular = await searchMt60('', 24);
  const popularIds = popular.map((item) => item.powerHourId || item.id).filter(Boolean);

  for (const spec of HOUR_SPECS) {
    const hourIds = [];
    for (const term of spec.terms) {
      try {
        const items = await searchMt60(term, 10);
        for (const item of items) {
          const id = item.powerHourId || item.id;
          const title = item.name || item.title || '';
          if (id && hourNameMatches(spec, title)) hourIds.push(id);
        }
      } catch (error) {
        console.warn(`MT60 search failed for "${term}":`, error.message);
      }
      await sleep(80);
    }

    const uniqueHourIds = [...new Set(hourIds)].slice(0, 8);
    let usedFallback = false;
    if (uniqueHourIds.length < 3) {
      usedFallback = true;
      try {
        const fallback = await searchMt60(spec.terms[0], 16);
        for (const item of fallback) {
          const id = item.powerHourId || item.id;
          if (id) uniqueHourIds.push(id);
        }
      } catch (error) {
        console.warn(`Fallback search failed for ${spec.name}:`, error.message);
      }
    }
    for (const hourId of [...new Set(uniqueHourIds)].slice(0, 10)) {
      try {
        const hour = await getMt60Hour(hourId);
        const hourTitle = hour.name || '';
        if (!usedFallback && !hourNameMatches(spec, hourTitle)) continue;
        for (const segment of hour.segments || []) {
          if (segment?.videoId) {
            byHour.get(spec.id).push(segment.videoId);
            global.push(segment.videoId);
          }
        }
      } catch (error) {
        console.warn(`MT60 hour ${hourId} failed:`, error.message);
      }
      await sleep(60);
    }
    console.log(`Harvested ${uniqueIds(byHour.get(spec.id)).length} candidate IDs for ${spec.name}`);
  }

  for (const hourId of popularIds.slice(0, 10)) {
    try {
      const hour = await getMt60Hour(hourId);
      for (const segment of hour.segments || []) {
        if (segment?.videoId) global.push(segment.videoId);
      }
    } catch (error) {
      console.warn(`Popular hour ${hourId} failed:`, error.message);
    }
  }

  return { byHour, global: uniqueIds(global) };
}

async function main() {
  console.log('Harvesting public MT60 playlist IDs...');
  const { byHour, global } = await harvestCandidates();
  const allIds = uniqueIds([...global, ...HOUR_SPECS.flatMap((spec) => byHour.get(spec.id) || [])]);
  console.log(`Verifying ${allIds.length} unique candidate IDs against YouTube oEmbed/noembed...`);

  let cache = {};
  try {
    cache = JSON.parse(await readFile(VERIFY_CACHE, 'utf8'));
  } catch {
    cache = {};
  }

  const verified = new Map();
  let checked = 0;
  await mapPool(allIds, async (videoId) => {
    const cached = cache[videoId];
    const meta = cached?.title ? cached : await verifyVideo(videoId);
    checked += 1;
    if (meta) {
      verified.set(videoId, meta);
      cache[videoId] = meta;
    } else {
      cache[videoId] = null;
    }
    if (checked % 50 === 0) {
      console.log(`Verified ${checked}/${allIds.length} (kept ${verified.size})`);
    }
  });

  await mkdir(dirname(VERIFY_CACHE), { recursive: true });
  await writeFile(VERIFY_CACHE, `${JSON.stringify(cache)}\n`);

  console.log(`Kept ${verified.size} live videos out of ${allIds.length} candidates`);
  if (verified.size < 200) {
    throw new Error(`Need hundreds of verified songs; only ${verified.size} survived verification.`);
  }

  const musicVerified = new Map([...verified.entries()].filter(([, meta]) => looksLikeMusic(meta)));
  console.log(`Kept ${musicVerified.size} music-like videos after title filtering`);
  if (musicVerified.size < 200) {
    throw new Error(`Need hundreds of verified songs; only ${musicVerified.size} survived music filtering.`);
  }

  const verifiedGlobal = allIds.filter((id) => musicVerified.has(id));
  const hours = [];

  for (const spec of HOUR_SPECS) {
    const used = new Set();
    const hint = THEME_HINTS[spec.id];
    const themedIds = uniqueIds(byHour.get(spec.id) || []).filter((id) => musicVerified.has(id));
    const ranked = hint
      ? [...themedIds].sort((a, b) => {
          const aHit = hint.test(`${musicVerified.get(a).title} ${musicVerified.get(a).channel}`) ? 0 : 1;
          const bHit = hint.test(`${musicVerified.get(b).title} ${musicVerified.get(b).channel}`) ? 0 : 1;
          return aHit - bHit;
        })
      : themedIds;
    const clipsMeta = takeClips(ranked, musicVerified, CLIP_COUNT, used);
    if (clipsMeta.length < CLIP_COUNT) {
      clipsMeta.push(...takeClips(verifiedGlobal, musicVerified, CLIP_COUNT - clipsMeta.length, used));
    }
    if (clipsMeta.length < CLIP_COUNT) {
      throw new Error(`${spec.name} only assembled ${clipsMeta.length} verified clips`);
    }

    hours.push({
      id: spec.id,
      name: spec.name,
      blurb: spec.blurb,
      categories: spec.categories,
      isPublic: true,
      userId: 'mytube61-curated',
      userDisplayName: 'MyTube61 Curated',
      createdAtMs: Date.UTC(2026, 11, 1),
      thumbnailUrl: clipsMeta[0].thumbnail,
      status: 'saved',
      clips: clipsMeta.map((clip, index) => ({
        id: `${spec.id}-clip-${index + 1}`,
        slot: index + 1,
        url: clip.url,
        start: 0,
        end: 60,
        thumbnail: clip.thumbnail,
        videoId: clip.videoId,
        title: clip.title,
        channel: clip.channel,
      })),
    });
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'Public MT60 playlist video IDs, verified live via YouTube oEmbed/noembed and mqdefault thumbnails',
    hourCount: hours.length,
    uniqueVideoCount: musicVerified.size,
    hours,
  };

  await mkdir(dirname(OUT_JSON), { recursive: true });
  await writeFile(OUT_JSON, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${hours.length} hours to ${OUT_JSON}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
