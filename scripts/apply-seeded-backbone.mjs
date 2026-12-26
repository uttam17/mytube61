#!/usr/bin/env node
/**
 * Prepend live-verified canonical music videos to each curated hour so
 * category pages open on recognizable songs, then refill to 61 clips.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_PATH = resolve(ROOT, 'src/data/seededHours.json');

const BACKBONE = {
  'seed-80s-anthems': ['djV11Xbc914','1w7OgIMMRc4','lDK9QqIzhwk','Zi_XLOBDo_Y','PIb6AZdTr-A','1k8craCGpgs','OMOGaugKpzs','fJ9rUzIMcZQ','qeMFqkcPYcg','btPJPFnesV4','9jK-NcRmVcw','CdqoNKCCt7A','YkADj0TPrJA','oRdxUFDoQe0','h_D3VFfhvs4','eH3giaIzONA','rY0WxgSXdEE','n4RjJKxsamQ','IxuThNgl3YA','LatorN4P9aA','8SbUC-UaAxE','dQw4w9WgXcQ'],
  'seed-80s-vs-90s': ['djV11Xbc914','Zi_XLOBDo_Y','hTWKbfoikeg','gJLIiF15wjQ','1w7OgIMMRc4','C-u5WLJ9Yk4','fJ9rUzIMcZQ','6Ejga4kJUts','lDK9QqIzhwk','eBG7P-K-r1Y'],
  'seed-90s-hits': ['gJLIiF15wjQ','C-u5WLJ9Yk4','hTWKbfoikeg','6Ejga4kJUts','4JkIs37a2JE','3JWTaaS7LdU','CduA0TULnow','1lyu1KKwC74','eBG7P-K-r1Y','xGytDsqkQY8'],
  'seed-90s-hip-hop': ['_JZom_gVfuw','QZXc39hT8t4','PBwAxmrE194','YVkUvmDQ3HY','5qm8PH4xAss'],
  'seed-90s-alternative': ['hTWKbfoikeg','6Ejga4kJUts','eBG7P-K-r1Y','1lyu1KKwC74','3mbBbFH9fAg','YlUKcNNmywk','3YxaaGgTQYM'],
  'seed-90s-rnb': ['3JWTaaS7LdU','0habxsuXW4g','6POZlJAZsok','eH3giaIzONA'],
  'seed-2000s-pop': ['C-u5WLJ9Yk4','CduA0TULnow','kffacxfA7G4','fLexgOxsZu0','8UVNT4wvIGY','ru0K8uYEZWw'],
  'seed-2000s-hip-hop': ['5qm8PH4xAss','YVkUvmDQ3HY','eDuRoPIOBjE','uelHwf8o7_U'],
  'seed-2000s-rock': ['kXYiU_JCYtU','0J2QdDbelmY','3YxaaGgTQYM','04F4xlWSFh0','gGdGFtwCNBE','CD-E-LDc384'],
  'seed-2010s-pop': ['JGwWNGJdvx8','OPf0YbXqDm0','nfWlot6h_JM','CevxZvSJLk8','My2FRPA3Gf8','fRh_vgS2dFE','09R8_2nJtjg','2vjPBrBU-TM','e-ORhEE9VVg','3tmd-ClpJxA'],
  'seed-2010s-hip-hop': ['uelHwf8o7_U','RgKAFK5djSk','2zNSgSzhBfM','QK8mJJJvaes','RubBzkZzpUA','eDuRoPIOBjE'],
  'seed-2010s-edm': ['60ItHLz5WEA','JRfuAukYTKg','pRpeEdMmmQ0','kJQP7kiw5Fk'],
  'seed-hip-hop-classics': ['_JZom_gVfuw','QZXc39hT8t4','PBwAxmrE194','5qm8PH4xAss','YVkUvmDQ3HY','uelHwf8o7_U'],
  'seed-pop-bangers': ['OPf0YbXqDm0','JGwWNGJdvx8','nfWlot6h_JM','gJLIiF15wjQ','C-u5WLJ9Yk4','eH3giaIzONA'],
  'seed-rock-pop-punk': ['1w7OgIMMRc4','hTWKbfoikeg','CD-E-LDc384','v2AC41dglnM','Rbm6GXllBiw','kXYiU_JCYtU','0J2QdDbelmY','7wtfhZwyrcc'],
  'seed-country-tailgate': [],
  'seed-edm-rave': ['60ItHLz5WEA','JRfuAukYTKg','pRpeEdMmmQ0'],
  'seed-indie-alt': ['gGdGFtwCNBE','0J2QdDbelmY','pXRviuL6vMY','8UVNT4wvIGY','3dm_5qWWDV8','1lyu1KKwC74'],
  'seed-rnb-soul': ['3JWTaaS7LdU','0habxsuXW4g','6POZlJAZsok'],
  'seed-party-classics': ['OPf0YbXqDm0','5qm8PH4xAss','btPJPFnesV4','YVkUvmDQ3HY','dQw4w9WgXcQ','JGwWNGJdvx8'],
  'seed-pregame': ['5qm8PH4xAss','YVkUvmDQ3HY','OPf0YbXqDm0','7wtfhZwyrcc','v2AC41dglnM'],
  'seed-throwbacks': ['dQw4w9WgXcQ','djV11Xbc914','gJLIiF15wjQ','C-u5WLJ9Yk4','hTWKbfoikeg','5qm8PH4xAss'],
  'seed-one-hit-wonders': ['4JkIs37a2JE','xGytDsqkQY8','8UVNT4wvIGY','dQw4w9WgXcQ'],
  'seed-karaoke-night': ['fJ9rUzIMcZQ','1k8craCGpgs','3JWTaaS7LdU','lp-EO5I60KA','hLQl3WQQoQ0','8xg3vE8Ie_E'],
  'seed-summer-bbq': ['OPf0YbXqDm0','ru0K8uYEZWw','pRpeEdMmmQ0','JGwWNGJdvx8'],
  'seed-college-party': ['5qm8PH4xAss','YVkUvmDQ3HY','OPf0YbXqDm0','QK8mJJJvaes','2zNSgSzhBfM'],
  'seed-late-night-drive': ['lp-EO5I60KA','2Vv-BfVoq4g','hLQl3WQQoQ0','nSDgHBxUbVQ','0habxsuXW4g'],
  'seed-girl-power': ['gJLIiF15wjQ','C-u5WLJ9Yk4','PIb6AZdTr-A','eH3giaIzONA','CevxZvSJLk8','My2FRPA3Gf8','nfWlot6h_JM','2vjPBrBU-TM'],
  'seed-2000s-throwback-party': ['5qm8PH4xAss','CduA0TULnow','kffacxfA7G4','YVkUvmDQ3HY','fLexgOxsZu0'],
  'seed-90s-party': ['gJLIiF15wjQ','C-u5WLJ9Yk4','5qm8PH4xAss','hTWKbfoikeg','4JkIs37a2JE'],
  'seed-2010s-party': ['OPf0YbXqDm0','JGwWNGJdvx8','kJQP7kiw5Fk','nfWlot6h_JM','60ItHLz5WEA'],
  'seed-workout-pump': ['btPJPFnesV4','v2AC41dglnM','7wtfhZwyrcc','CD-E-LDc384','5qm8PH4xAss','OPf0YbXqDm0'],
};

async function verify(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`);
  if (!response.ok) return null;
  const data = await response.json();
  if (typeof data.title !== 'string' || !data.title.trim()) return null;
  const thumb = await fetch(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, { method: 'HEAD' });
  if (!thumb.ok) return null;
  return {
    videoId,
    title: data.title.trim(),
    channel: typeof data.author_name === 'string' && data.author_name.trim() ? data.author_name.trim() : 'YouTube',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    url: watchUrl,
  };
}

const catalog = JSON.parse(await readFile(DATA_PATH, 'utf8'));
const verified = new Map();
const needed = [...new Set(Object.values(BACKBONE).flat())];
for (const id of needed) {
  const meta = await verify(id);
  if (!meta) {
    console.error(`Backbone ID failed verification: ${id}`);
    process.exit(1);
  }
  verified.set(id, meta);
}

const unique = new Set();
for (const hour of catalog.hours) {
  const used = new Set();
  const clips = [];
  for (const id of BACKBONE[hour.id] || []) {
    const meta = verified.get(id);
    if (!meta || used.has(id)) continue;
    used.add(id);
    clips.push(meta);
  }
  for (const clip of hour.clips) {
    if (clips.length >= 61) break;
    if (!clip.videoId || used.has(clip.videoId)) continue;
    used.add(clip.videoId);
    clips.push({
      videoId: clip.videoId,
      title: clip.title,
      channel: clip.channel,
      thumbnail: clip.thumbnail,
      url: clip.url,
    });
  }
  if (clips.length < 61) {
    throw new Error(`${hour.id} only has ${clips.length} clips after backbone merge`);
  }
  hour.clips = clips.slice(0, 61).map((clip, index) => ({
    id: `${hour.id}-clip-${index + 1}`,
    slot: index + 1,
    url: clip.url,
    start: 0,
    end: 60,
    thumbnail: clip.thumbnail,
    videoId: clip.videoId,
    title: clip.title,
    channel: clip.channel,
  }));
  hour.thumbnailUrl = hour.clips[0].thumbnail;
  hour.clips.forEach((clip) => unique.add(clip.videoId));
}

catalog.uniqueVideoCount = unique.size;
catalog.generatedAt = new Date().toISOString();
await writeFile(DATA_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Updated ${catalog.hours.length} hours with verified backbone clips (${unique.size} unique IDs)`);
