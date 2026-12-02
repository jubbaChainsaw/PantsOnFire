import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PICTURE_CONTENT_WAVES, ALL_WAVE_CATEGORY_IDS } from '../../src/data/pictureWaveRegistry.js';
import { CATEGORY_PROMPT_PACKS } from '../../src/data/packs/categoryPromptPacks.js';
import { DEFAULT_CATEGORIES } from '../../src/data/categories.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const { lintManifest } = require('../../scripts/lib/pictureManifestLicense.cjs');

function setFromIds(categories) {
  return new Set(categories.map((category) => category.id));
}

test('ALL_WAVE_CATEGORY_IDS covers 50 unique Hot Seat category ids', () => {
  assert.equal(ALL_WAVE_CATEGORY_IDS.length, 50);

  const waveIds = new Set(ALL_WAVE_CATEGORY_IDS);
  assert.equal(waveIds.size, 50, 'wave category ids must be unique');

  const packIds = setFromIds(CATEGORY_PROMPT_PACKS);
  const defaultIds = setFromIds(DEFAULT_CATEGORIES);

  assert.deepEqual(waveIds, packIds, 'wave ids must match CATEGORY_PROMPT_PACKS');
  assert.deepEqual(waveIds, defaultIds, 'wave ids must match DEFAULT_CATEGORIES');
});

test('every wave has valid packId, minPairs sum, and shipped boolean', () => {
  const seenPackIds = new Set();

  for (const wave of PICTURE_CONTENT_WAVES) {
    assert.match(wave.packId, /-v1$/, `packId must end with -v1: ${wave.packId}`);
    assert.equal(
      seenPackIds.has(wave.packId),
      false,
      `duplicate packId: ${wave.packId}`,
    );
    seenPackIds.add(wave.packId);

    const categoryMinSum = wave.categories.reduce((sum, category) => sum + category.minPairs, 0);
    assert.equal(
      wave.minPairs,
      categoryMinSum,
      `wave ${wave.id} minPairs must equal sum of category minPairs`,
    );

    assert.equal(typeof wave.shipped, 'boolean', `wave ${wave.id} shipped must be boolean`);
  }
});

test('wave-02 places and animals expansion is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-02');
  assert.ok(wave, 'wave-02 must be registered');
  assert.equal(wave.packId, 'wave-02-places-animals-v1');
  assert.equal(wave.label, 'Places and Animals expansion');
  assert.equal(wave.minPairs, 20);
  assert.equal(wave.shipped, true, 'wave-02 must be shipped');

  const places = wave.categories.find((category) => category.id === 'places');
  const animals = wave.categories.find((category) => category.id === 'animals');
  assert.equal(places?.minPairs, 10);
  assert.equal(animals?.minPairs, 10);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-02: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const counts = new Map();
  for (const entry of manifest.entries || []) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
  }
  assert.ok((counts.get('places') || 0) >= 10, `places pairs: ${counts.get('places') || 0}`);
  assert.ok((counts.get('animals') || 0) >= 10, `animals pairs: ${counts.get('animals') || 0}`);

  const titles = (manifest.entries || []).flatMap((entry) => [entry.main, entry.imposter]);
  assert.equal(titles.includes('Christ the Redeemer'), false);
  const liberty = (manifest.entries || []).find((entry) => entry.entryId === 'places-01');
  assert.equal(liberty?.imposter, 'Leshan Giant Buddha');
  const pisa = (manifest.entries || []).find((entry) => entry.entryId === 'places-10');
  assert.match(pisa?.sourceMain?.attributionText || '', /Pisa - Leaning Tower/);
  assert.match(pisa?.sourceMain?.attributionText || '', /Resized to 1280px width/);
  const wolf = (manifest.entries || []).find((entry) => entry.entryId === 'animals-03');
  assert.equal(wolf?.sourceMain?.licenseType, 'cc-by');
  assert.match(wolf?.sourceMain?.attributionText || '', /Steve Jurvetson/);
  assert.match(wolf?.sourceMain?.attributionText || '', /Resized to 960px width/);
  const wallaby = (manifest.entries || []).find((entry) => entry.entryId === 'animals-09');
  assert.equal(/Lmbuga/.test(wallaby?.sourceImposter?.attributionText || ''), false);
});

const PRIOR_PACK_IDS = [
  'core-v1',
  'city-scenes-v1',
  'coastal-v1',
  'wave-01-science-history-v1',
  'wave-02-places-animals-v1',
];

function readPackTitles(packId) {
  const manifestPath = path.join(repoRoot, 'public/assets/graphic-packs/picture', packId, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  return (manifest.entries || []).flatMap((entry) => [entry.main, entry.imposter]);
}

function jpegSize(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return null;
  }
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buffer.length) break;
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}

test('wave-03 food jobs hobbies and fashion is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-03');
  assert.ok(wave, 'wave-03 must be registered');
  assert.equal(wave.packId, 'wave-03-food-jobs-hobbies-fashion-v1');
  assert.equal(wave.label, 'Food, Jobs, Hobbies, Fashion Fails');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-03 must be shipped');

  const food = wave.categories.find((category) => category.id === 'food');
  const jobs = wave.categories.find((category) => category.id === 'jobs');
  const hobbies = wave.categories.find((category) => category.id === 'hobbies');
  const fashion = wave.categories.find((category) => category.id === 'fashion-fails');
  assert.equal(food?.minPairs, 10);
  assert.equal(jobs?.minPairs, 10);
  assert.equal(hobbies?.minPairs, 10);
  assert.equal(fashion?.minPairs, 10);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-03: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-03 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-03 title: ${title}`);
      seenTitles.add(key);
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      assert.equal(
        entry[key]?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object clue with subjectRights none`,
      );
      assert.notEqual(entry[key]?.subjectRights, 'living-person');
    }
  }
  assert.equal(counts.get('food'), 10, 'wave-03 food must ship exactly 10 pairs');
  assert.equal(counts.get('jobs'), 10, 'wave-03 jobs must ship exactly 10 pairs');
  assert.equal(counts.get('hobbies'), 10, 'wave-03 hobbies must ship exactly 10 pairs');
  assert.equal(counts.get('fashion-fails'), 10, 'wave-03 fashion-fails must ship exactly 10 pairs');

  const priorTitles = new Set(
    PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-03 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_04_PRIOR_PACK_IDS = [
  ...PRIOR_PACK_IDS,
  'wave-03-food-jobs-hobbies-fashion-v1',
];

const WAVE_04_BRAND_TITLE = /\b(delta|emirates|lufthansa|ryanair|easyjet|klm|jetblue|ferrari|lamborghini|porsche|bmw|mercedes|toyota|honda|tesla|audi|volkswagen|nissan|ford|chevrolet)\b|\b(united|american|british|qatar|southwest|spirit|alaska)\s+air|\bairline\b|\blogo\b/i;

test('wave-04 cars travel party and festivals is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-04');
  assert.ok(wave, 'wave-04 must be registered');
  assert.equal(wave.packId, 'wave-04-cars-travel-party-festivals-v1');
  assert.equal(wave.label, 'Cars, Travel Disasters, Party, Festivals');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-04 must be shipped');

  const cars = wave.categories.find((category) => category.id === 'cars-motors');
  const travel = wave.categories.find((category) => category.id === 'travel-disasters');
  const party = wave.categories.find((category) => category.id === 'party');
  const festivals = wave.categories.find((category) => category.id === 'festivals-holidays');
  assert.equal(cars?.minPairs, 10);
  assert.equal(travel?.minPairs, 10);
  assert.equal(party?.minPairs, 10);
  assert.equal(festivals?.minPairs, 10);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-04: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-04 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-04 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_04_BRAND_TITLE,
        `${entry.entryId} title must not use an airline or manufacturer brand as the clue: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      assert.equal(
        entry[key]?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object clue with subjectRights none`,
      );
      assert.notEqual(entry[key]?.subjectRights, 'living-person');
    }
  }
  assert.equal(counts.get('cars-motors'), 10, 'wave-04 cars-motors must ship exactly 10 pairs');
  assert.equal(counts.get('travel-disasters'), 10, 'wave-04 travel-disasters must ship exactly 10 pairs');
  assert.equal(counts.get('party'), 10, 'wave-04 party must ship exactly 10 pairs');
  assert.equal(counts.get('festivals-holidays'), 10, 'wave-04 festivals-holidays must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_04_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-04 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_05_PRIOR_PACK_IDS = [
  ...WAVE_04_PRIOR_PACK_IDS,
  'wave-04-cars-travel-party-festivals-v1',
];

const WAVE_05_BLOCKED_TITLE = /\b(harvard|yale|oxford|cambridge|stanford|princeton|crest|logo|gore|wound|corpse|autopsy|surgery|einstein)\b|\b(m\.?i\.?t\.?|ucla)\b/i;

test('wave-05 superstitions school roommate and weird is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-05');
  assert.ok(wave, 'wave-05 must be registered');
  assert.equal(wave.packId, 'wave-05-superstitions-school-roommate-weird-v1');
  assert.equal(wave.label, 'Superstitions, School, Roommate Chaos, Weird');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-05 must be shipped');

  const superstitions = wave.categories.find((category) => category.id === 'superstitions');
  const school = wave.categories.find((category) => category.id === 'school-uni');
  const roommate = wave.categories.find((category) => category.id === 'roommate-chaos');
  const weird = wave.categories.find((category) => category.id === 'weird');
  assert.equal(superstitions?.minPairs, 10);
  assert.equal(school?.minPairs, 10);
  assert.equal(roommate?.minPairs, 10);
  assert.equal(weird?.minPairs, 10);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-05: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-05 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-05 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_05_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of school brands, gore, and estate names: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      assert.equal(
        entry[key]?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object clue with subjectRights none`,
      );
      assert.notEqual(entry[key]?.subjectRights, 'living-person');
    }
  }
  assert.equal(counts.get('superstitions'), 10, 'wave-05 superstitions must ship exactly 10 pairs');
  assert.equal(counts.get('school-uni'), 10, 'wave-05 school-uni must ship exactly 10 pairs');
  assert.equal(counts.get('roommate-chaos'), 10, 'wave-05 roommate-chaos must ship exactly 10 pairs');
  assert.equal(counts.get('weird'), 10, 'wave-05 weird must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_05_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-05 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_06_PRIOR_PACK_IDS = [
  ...WAVE_05_PRIOR_PACK_IDS,
  'wave-05-superstitions-school-roommate-weird-v1',
];

const WAVE_06_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_06_BLOCKED_TITLE = /\b(taylor swift|beyonc[eé]|rihanna|zendaya|messi|ronaldo|adele|keanu|harry potter|hunger games|percy jackson|lord of the rings|persistence of memory|guernica|nighthawks|the son of man|weeping woman|einstein|hollywood sign|atomium|oscar|academy award|nike|lego|barbie|coca-cola|starbucks|logo)\b/i;

test('wave-06 art books pic-mix and history props is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-06');
  assert.ok(wave, 'wave-06 must be registered');
  assert.equal(wave.packId, 'wave-06-art-books-picmix-history-v1');
  assert.equal(wave.label, 'Art, Books, Pic & Mix, History props');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-06 must be shipped');

  const art = wave.categories.find((category) => category.id === 'art');
  const books = wave.categories.find((category) => category.id === 'books');
  const picMix = wave.categories.find((category) => category.id === 'pic-mix');
  const celebrities = wave.categories.find((category) => category.id === 'celebrities');
  assert.equal(art?.minPairs, 10);
  assert.equal(books?.minPairs, 10);
  assert.equal(picMix?.minPairs, 10);
  assert.equal(celebrities?.minPairs, 10);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-06: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-06 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-06 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_06_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of living celebrities, trademarks, and copyrighted works: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_06_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      if (entry.groupId === 'celebrities' && source?.subjectRights === 'public-domain-person') {
        assert.equal(
          source.licenseType,
          'public-domain',
          `${entry.entryId} ${key} historical portrait must be public domain`,
        );
      } else {
        assert.equal(
          source?.subjectRights,
          'none',
          `${entry.entryId} ${key} must be an object or artwork clue with subjectRights none`,
        );
      }
    }
  }
  assert.equal(counts.get('art'), 10, 'wave-06 art must ship exactly 10 pairs');
  assert.equal(counts.get('books'), 10, 'wave-06 books must ship exactly 10 pairs');
  assert.equal(counts.get('pic-mix'), 10, 'wave-06 pic-mix must ship exactly 10 pairs');
  assert.equal(counts.get('celebrities'), 10, 'wave-06 celebrities must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_06_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-06 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_07_PRIOR_PACK_IDS = [
  ...WAVE_06_PRIOR_PACK_IDS,
  'wave-06-art-books-picmix-history-v1',
];

const WAVE_07_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_07_BLOCKED_TITLE = /\b(messi|ronaldo|lebron|serena|federer|nadal|brady|mahomes|taylor swift|beyonc[eé]|drake|adele|weeknd|rihanna|nike|adidas|fifa|nba|nfl|mlb|nhl|olympic|broadway|west end|playstation|xbox|nintendo|apple|windows|microsoft|google|wwe|disney|album cover|logo)\b/i;

test('wave-07 sports music tech and theatre is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-07');
  assert.ok(wave, 'wave-07 must be registered');
  assert.equal(wave.packId, 'wave-07-sports-music-tech-theatre-v1');
  assert.equal(wave.label, 'Sports, Music, Tech, Theatre');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-07 must be shipped');

  const sports = wave.categories.find((category) => category.id === 'sports');
  const music = wave.categories.find((category) => category.id === 'music');
  const tech = wave.categories.find((category) => category.id === 'tech');
  const theatre = wave.categories.find((category) => category.id === 'theatre');
  assert.equal(sports?.minPairs, 10);
  assert.equal(music?.minPairs, 10);
  assert.equal(tech?.minPairs, 10);
  assert.equal(theatre?.minPairs, 10);
  assert.match(sports?.clueTypes || '', /no living player likeness/i);
  assert.match(music?.clueTypes || '', /no real album covers/i);
  assert.match(tech?.clueTypes || '', /no Apple/i);
  assert.match(theatre?.clueTypes || '', /empty stages/i);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-07: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-07 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-07 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_07_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of living players, performers, and brand marks: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_07_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object or venue clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  assert.equal(counts.get('sports'), 10, 'wave-07 sports must ship exactly 10 pairs');
  assert.equal(counts.get('music'), 10, 'wave-07 music must ship exactly 10 pairs');
  assert.equal(counts.get('tech'), 10, 'wave-07 tech must ship exactly 10 pairs');
  assert.equal(counts.get('theatre'), 10, 'wave-07 theatre must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_07_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-07 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_08_PRIOR_PACK_IDS = [
  ...WAVE_07_PRIOR_PACK_IDS,
  'wave-07-sports-music-tech-theatre-v1',
];

const WAVE_08_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_08_BLOCKED_TITLE = /\b(lego|barbie|hot\s?wheels|disney|pok[eé]mon|funko|nintendo|playstation|xbox|sega|atari|netflix|hulu|hbo|bbc|nbc|oscar|gopro|mario|pikachu|poster|logo)\b/i;

test('wave-08 movies tv games and toys is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-08');
  assert.ok(wave, 'wave-08 must be registered');
  assert.equal(wave.packId, 'wave-08-movies-tv-games-toys-v1');
  assert.equal(wave.label, 'Movies, TV, Games, Toys');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-08 must be shipped');

  const movies = wave.categories.find((category) => category.id === 'movies');
  const tv = wave.categories.find((category) => category.id === 'tv');
  const games = wave.categories.find((category) => category.id === 'games');
  const toys = wave.categories.find((category) => category.id === 'toys');
  assert.equal(movies?.minPairs, 10);
  assert.equal(tv?.minPairs, 10);
  assert.equal(games?.minPairs, 10);
  assert.equal(toys?.minPairs, 10);
  assert.match(movies?.clueTypes || '', /no poster art/i);
  assert.match(tv?.clueTypes || '', /no show stills/i);
  assert.match(games?.clueTypes || '', /no box art/i);
  assert.match(toys?.clueTypes || '', /no LEGO/i);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-08: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-08 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-08 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_08_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of posters, show stills, box art, and brand marks: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_08_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  assert.equal(counts.get('movies'), 10, 'wave-08 movies must ship exactly 10 pairs');
  assert.equal(counts.get('tv'), 10, 'wave-08 tv must ship exactly 10 pairs');
  assert.equal(counts.get('games'), 10, 'wave-08 games must ship exactly 10 pairs');
  assert.equal(counts.get('toys'), 10, 'wave-08 toys must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_08_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-08 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_09_PRIOR_PACK_IDS = [
  ...WAVE_08_PRIOR_PACK_IDS,
  'wave-08-movies-tv-games-toys-v1',
];

const WAVE_10_PRIOR_PACK_IDS = [
  ...WAVE_09_PRIOR_PACK_IDS,
  'wave-09-combat-comedy-gameshows-horror-v1',
];

const WAVE_10_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_10_BLOCKED_TITLE = /\b(hamilton|wicked|phantom|lion king|eurovision|\bebu\b|fender|gibson|marshall|meinl|hagstr[oö]m|sandberg|cherry\s*mx|albion|motorola|rubik'?s?|nintendo|pok[eé]mon|star wars|marvel|harry potter|warhammer|dungeons\s*(?:&|and)\s*dragons|logo)\b/i;

const WAVE_09_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_09_BLOCKED_TITLE = /\b(wwe|aew|\bnwa\b|wcw|\bufc\b|bellator|motogp|nascar|formula\s*1|\bf1\b|jeopardy|wheel of fortune|deal or no deal|ghostface|freddy|jason voorhees|michael myers|pennywise|logo)\b/i;

test('wave-09 combat comedy gameshows and horror is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-09');
  assert.ok(wave, 'wave-09 must be registered');
  assert.equal(wave.packId, 'wave-09-combat-comedy-gameshows-horror-v1');
  assert.equal(wave.label, 'Wrestling, UFC, Motorsport, Comedy, Game Shows, Horror');
  assert.equal(wave.minPairs, 60);
  assert.equal(wave.shipped, true, 'wave-09 must be shipped');

  const wrestling = wave.categories.find((category) => category.id === 'wrestling');
  const ufc = wave.categories.find((category) => category.id === 'ufc');
  const motorsport = wave.categories.find((category) => category.id === 'motorsport');
  const comedy = wave.categories.find((category) => category.id === 'comedy');
  const gameShows = wave.categories.find((category) => category.id === 'game-shows');
  const horror = wave.categories.find((category) => category.id === 'horror');
  assert.equal(wrestling?.minPairs, 10);
  assert.equal(ufc?.minPairs, 10);
  assert.equal(motorsport?.minPairs, 10);
  assert.equal(comedy?.minPairs, 10);
  assert.equal(gameShows?.minPairs, 10);
  assert.equal(horror?.minPairs, 10);
  assert.match(wrestling?.clueTypes || '', /no WWE marks/i);
  assert.match(ufc?.clueTypes || '', /no UFC marks/i);
  assert.match(motorsport?.clueTypes || '', /no team liveries/i);
  assert.match(comedy?.clueTypes || '', /no living comedian/i);
  assert.match(gameShows?.clueTypes || '', /no ITV or network marks/i);
  assert.match(horror?.clueTypes || '', /no film stills/i);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-09: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 60, 'wave-09 must ship exactly 60 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-09 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_09_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of league marks, show logos, and branded slashers: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_09_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object or venue clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  assert.equal(counts.get('wrestling'), 10, 'wave-09 wrestling must ship exactly 10 pairs');
  assert.equal(counts.get('ufc'), 10, 'wave-09 ufc must ship exactly 10 pairs');
  assert.equal(counts.get('motorsport'), 10, 'wave-09 motorsport must ship exactly 10 pairs');
  assert.equal(counts.get('comedy'), 10, 'wave-09 comedy must ship exactly 10 pairs');
  assert.equal(counts.get('game-shows'), 10, 'wave-09 game-shows must ship exactly 10 pairs');
  assert.equal(counts.get('horror'), 10, 'wave-09 horror must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_09_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-09 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

test('wave-10 musicals eurovision bands and nerd culture is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-10');
  assert.ok(wave, 'wave-10 must be registered');
  assert.equal(wave.packId, 'wave-10-musicals-eurovision-bands-nerd-v1');
  assert.equal(wave.label, 'Musicals, Eurovision, Bands, Nerd Culture');
  assert.equal(wave.minPairs, 40);
  assert.equal(wave.shipped, true, 'wave-10 must be shipped');

  const musicals = wave.categories.find((category) => category.id === 'musicals');
  const eurovision = wave.categories.find((category) => category.id === 'eurovision');
  const bands = wave.categories.find((category) => category.id === 'girl-bands-vs-boy-bands');
  const nerd = wave.categories.find((category) => category.id === 'nerd-culture');
  assert.equal(musicals?.minPairs, 10);
  assert.equal(eurovision?.minPairs, 10);
  assert.equal(bands?.minPairs, 10);
  assert.equal(nerd?.minPairs, 10);
  assert.match(musicals?.clueTypes || '', /no West End stills/i);
  assert.match(eurovision?.clueTypes || '', /no official Eurovision logo/i);
  assert.match(bands?.clueTypes || '', /no living band members/i);
  assert.match(nerd?.clueTypes || '', /no franchise marks/i);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-10: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 40, 'wave-10 must ship exactly 40 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-10 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_10_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of show marks, event brands, hardware logos, and franchise names: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const credit = `${entry[key]?.attributionText || ''} ${entry[key]?.rightsNotes || ''}`;
      assert.doesNotMatch(
        credit,
        WAVE_10_BLOCKED_TITLE,
        `${entry.entryId} ${key} credit must stay free of show marks and hardware brands: ${credit}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_10_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object or venue clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  assert.equal(counts.get('musicals'), 10, 'wave-10 musicals must ship exactly 10 pairs');
  assert.equal(counts.get('eurovision'), 10, 'wave-10 eurovision must ship exactly 10 pairs');
  assert.equal(counts.get('girl-bands-vs-boy-bands'), 10, 'wave-10 bands must ship exactly 10 pairs');
  assert.equal(counts.get('nerd-culture'), 10, 'wave-10 nerd-culture must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_10_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-10 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_11_PRIOR_PACK_IDS = [
  ...WAVE_10_PRIOR_PACK_IDS,
  'wave-10-musicals-eurovision-bands-nerd-v1',
];

const WAVE_11_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_11_BLOCKED_TITLE = /\b(disney|looney|pixar|simpsons|spongebob|ghibli|pok[eé]mon|naruto|dragon\s*ball|one\s*piece|marvel|\bdc\b|monopoly|scrabble|catan|cluedo|warhammer|sony|nintendo|apple|polaroid|kodak|logo)\b/i;

test('wave-11 anime cartoons comics nostalgia and board games is shipped with ten pairs in each category', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-11');
  assert.ok(wave, 'wave-11 must be registered');
  assert.equal(wave.packId, 'wave-11-anime-cartoons-comics-nostalgia-boardgames-v1');
  assert.equal(wave.label, 'Anime, Cartoons, Comics, Nostalgia, Board Games');
  assert.equal(wave.minPairs, 50);
  assert.equal(wave.shipped, true, 'wave-11 must be shipped');

  const anime = wave.categories.find((category) => category.id === 'anime');
  const cartoons = wave.categories.find((category) => category.id === 'cartoons');
  const comics = wave.categories.find((category) => category.id === 'comic-books-manga');
  const nostalgia = wave.categories.find((category) => category.id === 'childhood-nostalgia');
  const board = wave.categories.find((category) => category.id === 'board-game-lore');
  assert.equal(anime?.minPairs, 10);
  assert.equal(cartoons?.minPairs, 10);
  assert.equal(comics?.minPairs, 10);
  assert.equal(nostalgia?.minPairs, 10);
  assert.equal(board?.minPairs, 10);
  assert.match(anime?.clueTypes || '', /no copyrighted character art/i);
  assert.match(cartoons?.clueTypes || '', /no studio characters/i);
  assert.match(comics?.clueTypes || '', /no Marvel/i);
  assert.match(nostalgia?.clueTypes || '', /no brand packaging/i);
  assert.match(board?.clueTypes || '', /no Catan, Monopoly/i);

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-11: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 50, 'wave-11 must ship exactly 50 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-11 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_11_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of copyrighted characters, published games, and brand marks: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const credit = `${entry[key]?.attributionText || ''} ${entry[key]?.rightsNotes || ''}`;
      assert.doesNotMatch(
        credit,
        WAVE_11_BLOCKED_TITLE,
        `${entry.entryId} ${key} credit must stay free of copyrighted characters and brand marks: ${credit}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const source = entry[key];
      assert.ok(
        WAVE_11_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object or artwork clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  assert.equal(counts.get('anime'), 10, 'wave-11 anime must ship exactly 10 pairs');
  assert.equal(counts.get('cartoons'), 10, 'wave-11 cartoons must ship exactly 10 pairs');
  assert.equal(counts.get('comic-books-manga'), 10, 'wave-11 comic-books-manga must ship exactly 10 pairs');
  assert.equal(counts.get('childhood-nostalgia'), 10, 'wave-11 childhood-nostalgia must ship exactly 10 pairs');
  assert.equal(counts.get('board-game-lore'), 10, 'wave-11 board-game-lore must ship exactly 10 pairs');

  const priorTitles = new Set(
    WAVE_11_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-11 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

const WAVE_12_PRIOR_PACK_IDS = [
  ...WAVE_11_PRIOR_PACK_IDS,
  'wave-11-anime-cartoons-comics-nostalgia-boardgames-v1',
];

const WAVE_12_FREE_LICENSES = new Set(['cc0', 'public-domain', 'cc-by', 'cc-by-sa']);

const WAVE_12_BLOCKED_TITLE = /\b(nike|adidas|apple|samsung|google|android|tiktok|instagram|whatsapp|spotify|netflix|coca-?cola|pepsi|starbucks|mcdonald|amazon|iphone|logo|distracted boyfriend|grumpy cat|success kid|harlem shake)\b/i;

test('wave-12 myths conspiracy dating slang brands apps and memes is shipped', () => {
  const wave = PICTURE_CONTENT_WAVES.find((item) => item.id === 'wave-12');
  assert.ok(wave, 'wave-12 must be registered');
  assert.equal(wave.packId, 'wave-12-myths-conspiracy-dating-slang-brands-apps-memes-v1');
  assert.equal(wave.label, 'Myths, Conspiracy Lite, Dating, Slang, Brands, Apps, Memes');
  assert.equal(wave.minPairs, 55);
  assert.equal(wave.shipped, true, 'wave-12 must be shipped');

  const expected = [
    ['mythical-creatures', 10, /public-domain art/i],
    ['conspiracy-lite', 10, /no real-person/i],
    ['dating-bios', 10, /no dating-app logos/i],
    ['internet-slang', 10, /no meme templates/i],
    ['brands', 5, /never a real logo/i],
    ['mobile-apps', 5, /no Apple/i],
    ['memes-viral', 5, /no stolen viral/i],
  ];
  assert.equal(wave.categories.length, expected.length);
  for (const [id, minPairs, cluePattern] of expected) {
    const category = wave.categories.find((item) => item.id === id);
    assert.equal(category?.minPairs, minPairs, `${id} minPairs`);
    assert.match(category?.clueTypes || '', cluePattern, `${id} clueTypes`);
  }

  const manifestPath = path.join(
    repoRoot,
    'public/assets/graphic-packs/picture',
    wave.packId,
    'manifest.json',
  );
  assert.equal(existsSync(manifestPath), true, `missing manifest for wave-12: ${manifestPath}`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, wave.packId);
  const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
  assert.equal(
    lintResult.ok,
    true,
    `lint failed for ${wave.packId}: ${(lintResult.problems || []).join('; ')}`,
  );

  const entries = manifest.entries || [];
  assert.equal(entries.length, 55, 'wave-12 must ship exactly 55 pairs');

  const counts = new Map();
  const seenTitles = new Set();
  for (const entry of entries) {
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1);
    for (const title of [entry.main, entry.imposter]) {
      const key = String(title || '').trim().toLowerCase();
      assert.equal(seenTitles.has(key), false, `duplicate wave-12 title: ${title}`);
      seenTitles.add(key);
      assert.doesNotMatch(
        title,
        WAVE_12_BLOCKED_TITLE,
        `${entry.entryId} title must stay free of brand marks and stolen meme names: ${title}`,
      );
    }
    for (const key of ['sourceMain', 'sourceImposter']) {
      const credit = `${entry[key]?.attributionText || ''} ${entry[key]?.rightsNotes || ''}`;
      assert.doesNotMatch(
        credit,
        WAVE_12_BLOCKED_TITLE,
        `${entry.entryId} ${key} credit must stay free of brand marks and stolen meme names: ${credit}`,
      );
      const source = entry[key];
      assert.ok(
        WAVE_12_FREE_LICENSES.has(source?.licenseType),
        `${entry.entryId} ${key} licenseType ${source?.licenseType} is not a free license`,
      );
      assert.equal(
        source?.subjectRights,
        'none',
        `${entry.entryId} ${key} must be an object or artwork clue with subjectRights none`,
      );
      assert.notEqual(source?.subjectRights, 'living-person');
      assert.notEqual(source?.subjectRights, 'estate-controlled');
      assert.notEqual(source?.subjectRights, 'editorial');
      assert.equal(typeof source?.attributionRequired, 'boolean', `${entry.entryId} ${key} attributionRequired`);
      assert.ok(source?.attributionText, `${entry.entryId} ${key} attributionText`);
      assert.ok(source?.sourcePageUrl, `${entry.entryId} ${key} sourcePageUrl`);
      assert.ok(source?.licenseUrl, `${entry.entryId} ${key} licenseUrl`);
    }
  }
  for (const [id, minPairs] of expected) {
    assert.equal(counts.get(id), minPairs, `wave-12 ${id} must ship exactly ${minPairs} pairs`);
  }

  const priorTitles = new Set(
    WAVE_12_PRIOR_PACK_IDS.flatMap((packId) => readPackTitles(packId)).map((title) => String(title).trim().toLowerCase()),
  );
  for (const title of seenTitles) {
    assert.equal(priorTitles.has(title), false, `wave-12 reuses an existing picture title: ${title}`);
  }

  const imagesDir = path.join(repoRoot, 'public/assets/graphic-packs/picture', wave.packId, 'images');
  for (const entry of entries) {
    for (const fileName of [entry.mainMediaFile, entry.imposterMediaFile]) {
      assert.match(fileName, /\.jpe?g$/i, `${entry.entryId} must ship a JPEG: ${fileName}`);
      const buffer = readFileSync(path.join(imagesDir, fileName));
      assert.ok(buffer.length >= 8 * 1024 && buffer.length <= 800 * 1024, `${fileName} size ${buffer.length} is outside 8 KB–800 KB`);
      const size = jpegSize(buffer);
      assert.ok(size, `${fileName} is not a readable JPEG`);
      assert.ok(size.width >= 800, `${fileName} width ${size.width} is below 800px`);
    }
  }
});

test('all twelve picture waves are shipped and cover every hot seat category', () => {
  assert.equal(PICTURE_CONTENT_WAVES.length, 12);
  const unshipped = PICTURE_CONTENT_WAVES.filter((wave) => wave.shipped !== true).map((wave) => wave.id);
  assert.deepEqual(unshipped, [], `every wave must be shipped, still false: ${unshipped.join(', ')}`);

  const shippedCategoryIds = new Set(
    PICTURE_CONTENT_WAVES.filter((wave) => wave.shipped).flatMap((wave) => wave.categories.map((category) => category.id)),
  );
  assert.equal(shippedCategoryIds.size, 50);
  assert.deepEqual(shippedCategoryIds, new Set(ALL_WAVE_CATEGORY_IDS));
  assert.deepEqual(shippedCategoryIds, new Set(DEFAULT_CATEGORIES.map((category) => category.id)));
});

test('shipped waves have lint-clean manifests with enough entries per category', () => {
  const shippedWaves = PICTURE_CONTENT_WAVES.filter((wave) => wave.shipped === true);

  for (const wave of shippedWaves) {
    const manifestPath = path.join(
      repoRoot,
      'public/assets/graphic-packs/picture',
      wave.packId,
      'manifest.json',
    );

    assert.equal(
      existsSync(manifestPath),
      true,
      `missing manifest for shipped wave ${wave.id}: ${manifestPath}`,
    );

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const lintResult = lintManifest(manifest, { repoRoot, checkFiles: true });
    assert.equal(
      lintResult.ok,
      true,
      `lint failed for ${wave.packId}: ${lintResult.problems.join('; ')}`,
    );

    const entryCountByCategory = new Map();
    for (const entry of manifest.entries || []) {
      const groupId = entry.groupId;
      entryCountByCategory.set(groupId, (entryCountByCategory.get(groupId) || 0) + 1);
    }

    for (const category of wave.categories) {
      const count = entryCountByCategory.get(category.id) || 0;
      assert.ok(
        count >= category.minPairs,
        `wave ${wave.id} category ${category.id}: expected >= ${category.minPairs} entries, got ${count}`,
      );
    }

    if (wave.id === 'wave-01') {
      const entries = manifest.entries || [];
      const science = entries.filter((entry) => entry.groupId === 'science');
      const historical = entries.filter((entry) => entry.groupId === 'historical-figures');
      assert.equal(science.length, 10, 'wave-01 science must ship exactly 10 pairs');
      assert.equal(historical.length, 10, 'wave-01 historical-figures must ship exactly 10 pairs');
      assert.equal(entries.length, 20, 'wave-01 must ship exactly 20 pairs');

      for (const entry of historical) {
        for (const key of ['sourceMain', 'sourceImposter']) {
          assert.equal(
            entry[key]?.licenseType,
            'public-domain',
            `${entry.entryId} ${key} must be a public-domain portrait`,
          );
          assert.equal(
            entry[key]?.subjectRights,
            'public-domain-person',
            `${entry.entryId} ${key} must record subjectRights public-domain-person`,
          );
          assert.equal(entry[key]?.provider, 'wikimedia', `${entry.entryId} ${key} provider`);
        }
        assert.doesNotMatch(
          `${entry.main} ${entry.imposter} ${entry.hint || ''}`,
          /\beinstein\b/i,
          `${entry.entryId} must not name Einstein`,
        );
      }

      for (const entry of science) {
        assert.equal(entry.sourceMain?.subjectRights, 'none', `${entry.entryId} sourceMain subjectRights`);
        assert.equal(entry.sourceImposter?.subjectRights, 'none', `${entry.entryId} sourceImposter subjectRights`);
        assert.doesNotMatch(
          `${entry.main} ${entry.imposter} ${entry.hint || ''}`,
          /\beinstein\b/i,
          `${entry.entryId} must not name Einstein`,
        );
      }
    }
  }
});
