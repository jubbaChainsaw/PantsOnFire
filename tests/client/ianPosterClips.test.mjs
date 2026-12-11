import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_THEME_NAMES, SECRET_THEME_NAMES } from '../../src/data/themeCatalog.js';
import { THEME_META } from '../../src/data/themes.js';
import { ROUND_TYPES } from '../../src/data/roundTypes.js';
import { normalizeThemeSelection } from '../../src/data/themeSelection.js';
import {
  IAN_POSTER_CLIP_MP4_PATHS,
  getIanPosterRoundStingerClip,
  getIanPosterThemeIntroClip,
  listIanPosterClipMp4Paths,
  resolveThemeHostIntroPlayback,
} from '../../src/data/ianPosterClips.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const THEME_INTROS = [
  ['Aliens', 'aliens'],
  ['Animals', 'animals'],
  ['Anime', 'anime'],
  ['Cartoons', 'cartoons'],
  ['Cops and Robbers', 'cops-and-robbers'],
  ['Cowboys', 'cowboys'],
  ['Default', 'default'],
  ['Flying Squad', 'flying-squad'],
  ['Gangsters', 'gangsters'],
  ['Ghosts and Ghouls', 'ghosts-and-ghouls'],
  ['Law and Order', 'law-and-order'],
  ['Medical', 'medical'],
  ['Medieval', 'medieval'],
  ['Military', 'military'],
  ['Murder Mystery', 'murder-mystery'],
  ['Pirates', 'pirates'],
  ['Rock Stars', 'rock-stars'],
  ['Sci-Fi', 'sci-fi'],
  ['Sports', 'sports'],
  ['Under the Sea', 'under-the-sea'],
  ['Vikings', 'vikings'],
];

const ROUND_STINGERS = [
  ['prompt', 'HOT SEAT'],
  ['opinion', 'TRUTH OR TWISTED'],
  ['picture', 'FLASH FRAME'],
  ['pairs', 'DOUBLE TAKE'],
  ['nameblame', 'NAME AND BLAME'],
  ['noise', 'SOUND OFF'],
  ['offtopic', 'OFF TOPIC DEFENSE'],
  ['chain', 'CHAIN REACTION'],
  ['twotruths', 'TWO TRUTHS, ONE FIRE'],
  ['boxonfire', 'LIAR LIAR, BOX ON FIRE'],
  ['sound', 'DODGY AUDIO'],
  ['video', 'CLIP TRAP'],
];

const EXPECTED_FALLBACK_THEMES = [
  'Carnival',
  'Cyberpunk',
  'Drag Queens',
  'Fever Dream Vol. 1',
  'Fever Dream Vol. 2',
  'Gladiators',
  'Monsters',
  'Mythology (Gods & Legends)',
  'Ninjas',
  'Post-Apocalypse',
  'Royalty',
  'Spies',
  'Superheroes',
  'Time Travelers',
  'Wizards & Witches',
  'Wrestlers',
];

test('each of the 21 themes resolves to its own looping intro pair', () => {
  assert.equal(THEME_INTROS.length, 21);
  for (const [name, slug] of THEME_INTROS) {
    const clip = getIanPosterThemeIntroClip(name);
    assert.ok(clip, `${name} should have an intro clip`);
    assert.equal(clip.slug, slug);
    assert.equal(clip.mp4, `/assets/videos/themes/${slug}-intro.mp4`);
    assert.equal(clip.webm, `/assets/videos/themes/${slug}-intro.webm`);
    assert.equal(getIanPosterThemeIntroClip(slug)?.mp4, clip.mp4);
    const playback = resolveThemeHostIntroPlayback(name);
    assert.equal(playback.mode, 'ian-poster-intro');
    assert.equal(playback.loop, true);
    assert.equal(playback.autoPlay, true);
    assert.equal(playback.muted, true);
    assert.equal(playback.playsInline, true);
    assert.equal(playback.clip.webm, clip.webm);
    assert.equal(playback.clip.mp4, clip.mp4);
  }
});

test('unmapped themes have no intro clip and fall back', () => {
  const known = [
    ...new Set([
      ...Object.keys(THEME_META),
      ...ALL_THEME_NAMES,
      ...SECRET_THEME_NAMES,
    ]),
  ];
  const fallback = known.filter((name) => !getIanPosterThemeIntroClip(name)).sort();
  assert.deepEqual(fallback, [...EXPECTED_FALLBACK_THEMES].sort());
  for (const name of EXPECTED_FALLBACK_THEMES) {
    assert.equal(getIanPosterThemeIntroClip(name), null);
    assert.equal(resolveThemeHostIntroPlayback(name).mode, 'fallback');
  }
  assert.equal(getIanPosterThemeIntroClip(''), null);
  assert.equal(getIanPosterThemeIntroClip('Not A Theme'), null);
  assert.equal(resolveThemeHostIntroPlayback('Spies', { reducedMotion: false }).mode, 'fallback');
  assert.equal(resolveThemeHostIntroPlayback('Default', { reducedMotion: true }).mode, 'fallback');
});

test('cowboys and gangsters keep their own intros instead of the cops alias', () => {
  const options = [
    { name: 'Cops and Robbers', isUnlocked: true },
    { name: 'Cowboys', isUnlocked: true },
    { name: 'Gangsters', isUnlocked: true },
    { name: 'Spies', isUnlocked: true },
    { name: 'Default', isUnlocked: true },
  ];
  assert.equal(normalizeThemeSelection('Cowboys', options), 'Cowboys');
  assert.equal(normalizeThemeSelection('Gangsters', options), 'Gangsters');
  assert.equal(getIanPosterThemeIntroClip('Cowboys').slug, 'cowboys');
  assert.equal(getIanPosterThemeIntroClip('Gangsters').slug, 'gangsters');
  assert.notEqual(getIanPosterThemeIntroClip('Cowboys').mp4, getIanPosterThemeIntroClip('Cops and Robbers').mp4);
  assert.equal(normalizeThemeSelection('Spies', options), 'Cops and Robbers');
  assert.equal(normalizeThemeSelection('Victorian', []), 'Murder Mystery');
  assert.equal(
    normalizeThemeSelection('Cowboys', [{ name: 'Cops and Robbers', isUnlocked: true }]),
    'Cops and Robbers',
  );
});

test('each of the 12 round types resolves a stinger with webm then mp4', () => {
  assert.equal(ROUND_STINGERS.length, 12);
  for (const [roundId, title] of ROUND_STINGERS) {
    assert.ok(ROUND_TYPES[roundId], `${roundId} exists in ROUND_TYPES`);
    const clip = getIanPosterRoundStingerClip(roundId);
    assert.ok(clip, roundId);
    assert.equal(clip.roundId, roundId);
    assert.equal(clip.title, title);
    assert.equal(clip.mp4, `/assets/videos/rounds/round-${roundId}-stinger.mp4`);
    assert.equal(clip.webm, `/assets/videos/rounds/round-${roundId}-stinger.webm`);
    assert.ok(clip.durationSeconds > 0);
  }
  assert.equal(getIanPosterRoundStingerClip(''), null);
  assert.equal(getIanPosterRoundStingerClip('not-a-round'), null);
});

test('every ian poster mp4 is on disk with a webm sibling', () => {
  const mp4s = listIanPosterClipMp4Paths();
  assert.equal(mp4s.length, 33);
  assert.deepEqual(mp4s, [...IAN_POSTER_CLIP_MP4_PATHS]);
  for (const publicPath of mp4s) {
    const mp4File = path.join(repoRoot, 'public', publicPath.replace(/^\//, ''));
    const webmFile = mp4File.replace(/\.mp4$/i, '.webm');
    assert.ok(fs.existsSync(mp4File), `missing ${publicPath}`);
    assert.ok(fs.existsSync(webmFile), `missing webm sibling for ${publicPath}`);
    assert.ok(fs.statSync(mp4File).size > 1000, publicPath);
  }
});
