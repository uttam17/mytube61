#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_PATH = resolve(ROOT, 'src/data/seededHours.json');
const VALID_SLUGS = new Set([
  '90s',
  '2000s',
  '2010s',
  '80s',
  'hip-hop',
  'pop',
  'rock',
  'country',
  'edm',
  'party-classics',
  'pregame',
  'throwbacks',
  'indie-alt',
  'rnb-soul',
]);
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

function fail(message) {
  console.error(`FAIL  ${message}`);
  process.exitCode = 1;
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

async function verifyLive(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembed = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`);
  if (oembed.ok) {
    const data = await oembed.json();
    if (typeof data.title === 'string' && data.title.trim()) return true;
  }
  const noembed = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`);
  if (!noembed.ok) return false;
  const data = await noembed.json();
  return Boolean(!data.error && typeof data.title === 'string' && data.title.trim());
}

const raw = JSON.parse(await readFile(DATA_PATH, 'utf8'));
const hours = Array.isArray(raw.hours) ? raw.hours : [];

if (hours.length < 30) fail(`expected at least 30 hours, found ${hours.length}`);
else pass(`${hours.length} curated hours`);

const hourIds = new Set();
const uniqueVideos = new Set();

for (const hour of hours) {
  if (!hour?.id || hourIds.has(hour.id)) fail(`duplicate or missing hour id: ${hour?.id}`);
  hourIds.add(hour.id);
  if (!hour.name?.trim()) fail(`${hour.id} is missing a name`);
  if (!Array.isArray(hour.categories) || hour.categories.length === 0) fail(`${hour.id} has no categories`);
  for (const slug of hour.categories || []) {
    if (!VALID_SLUGS.has(slug)) fail(`${hour.id} has invalid category slug ${slug}`);
  }
  if (!Array.isArray(hour.clips) || hour.clips.length === 0) fail(`${hour.id} has no clips`);
  if (hour.clips.length < 61) fail(`${hour.id} has ${hour.clips.length} clips; expected 61`);

  const clipIds = new Set();
  hour.clips.forEach((clip, index) => {
    if (!YT_ID.test(clip.videoId || '')) fail(`${hour.id} clip ${index + 1} has invalid video ID ${clip.videoId}`);
    if (!clip.title?.trim()) fail(`${hour.id} clip ${index + 1} is missing a title`);
    if (!clip.channel?.trim()) fail(`${hour.id} clip ${index + 1} is missing a channel`);
    if (clip.thumbnail !== `https://i.ytimg.com/vi/${clip.videoId}/mqdefault.jpg`) {
      fail(`${hour.id} clip ${index + 1} thumbnail is not mqdefault`);
    }
    if (clipIds.has(clip.videoId)) fail(`${hour.id} repeats video ID ${clip.videoId}`);
    clipIds.add(clip.videoId);
    uniqueVideos.add(clip.videoId);
  });
}

if (uniqueVideos.size < 200) fail(`expected hundreds of unique videos, found ${uniqueVideos.size}`);
else pass(`${uniqueVideos.size} unique verified video IDs`);

if (process.env.VALIDATE_LIVE === '1') {
  const ids = [...uniqueVideos];
  let liveOk = 0;
  for (const id of ids) {
    if (await verifyLive(id)) liveOk += 1;
    else fail(`live verification failed for ${id}`);
  }
  pass(`live-verified ${liveOk}/${ids.length} video IDs`);
}

if (!process.exitCode) {
  pass('seeded catalog integrity checks passed');
}
