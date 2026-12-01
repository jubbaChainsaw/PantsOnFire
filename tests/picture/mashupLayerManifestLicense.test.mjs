import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const {
  lintMashupManifest,
  findMashupManifestFiles,
} = require('../../scripts/lib/mashupLayerManifestLicense.cjs');

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function problemsText(result) {
  return (result?.problems || []).join('\n');
}

function assertIncludes(result, substring) {
  assert.equal(
    problemsText(result).includes(substring),
    true,
    `expected a problem containing ${JSON.stringify(substring)}, got:\n${problemsText(result)}`,
  );
}

function patternRaw(width, height, channels) {
  const raw = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * channels;
      raw[offset] = (x * 13 + y * 7) & 255;
      raw[offset + 1] = (x * 3 + y * 11) & 255;
      raw[offset + 2] = (x * 5 + y * 17) & 255;
      if (channels === 4) raw[offset + 3] = (x + y) % 5 === 0 ? 0 : 255;
    }
  }
  return raw;
}

async function writeNoiseJpeg(filePath, width, height) {
  await sharp(patternRaw(width, height, 3), { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 70 })
    .toFile(filePath);
}

async function writeNoisePng(filePath, width, height, { alpha }) {
  const channels = alpha ? 4 : 3;
  await sharp(patternRaw(width, height, channels), { raw: { width, height, channels } })
    .png()
    .toFile(filePath);
}

test('fixture manifest lints ok', async () => {
  const result = await lintMashupManifest(buildFixtureManifest(), { checkFiles: false });
  assert.equal(result.ok, true, problemsText(result));
  assert.deepEqual(result.problems, []);
});

test('rejects picture category, duplicate entryId, and a subject id without the sb- prefix', async () => {
  const manifest = clone(buildFixtureManifest({
    subjects: 1,
    containers: 1,
    headwear: 1,
    held: 1,
    backgrounds: 1,
  }));
  manifest.category = 'picture';
  const subject = manifest.entries.find((entry) => entry.slot === 'subject');
  subject.entryId = 'hat-wrong';
  manifest.entries.push(clone(manifest.entries[0]));

  const result = await lintMashupManifest(manifest, { checkFiles: false });
  assert.equal(result.ok, false);
  assertIncludes(result, 'unsupported category "picture"');
  assertIncludes(result, 'duplicate entryId');
  assertIncludes(result, 'entryId must start with "sb-"');
});

test('rejects cc-by-sa, non-none subjectRights, and a denylisted noun', async () => {
  const manifest = clone(buildFixtureManifest({
    subjects: 1,
    containers: 0,
    headwear: 0,
    held: 0,
    backgrounds: 0,
  }));
  const entry = manifest.entries[0];
  entry.noun = 'Taylor Swift hat';
  entry.source = {
    provider: 'wikimedia',
    providerId: 'File:Example_hat.png',
    contributor: 'Example Contributor',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example_hat.png',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    licenseType: 'cc-by-sa',
    attributionRequired: true,
    attributionText: 'Example Contributor, CC BY-SA 4.0',
    subjectRights: 'public-domain-person',
    rightsNotes: '',
  };

  const result = await lintMashupManifest(manifest, { checkFiles: false });
  assert.equal(result.ok, false);
  assertIncludes(result, 'licenseType "cc-by-sa" is not allowed for mashup layers');
  assertIncludes(result, 'subjectRights must be "none" for mashup layers');
  assertIncludes(result, 'denylist match (taylor-swift)');
});

test('accepts SIL OFL 1.1 for Noto Emoji layers', async () => {
  const manifest = clone(buildFixtureManifest({
    subjects: 1,
    containers: 0,
    headwear: 0,
    held: 0,
    backgrounds: 0,
  }));
  manifest.entries[0].source = {
    provider: 'noto-emoji',
    providerId: 'emoji_u1f996',
    contributor: 'Google LLC',
    sourcePageUrl: 'https://github.com/googlefonts/noto-emoji',
    license: 'SIL Open Font License 1.1',
    licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
    licenseType: 'ofl-1.1',
    attributionRequired: true,
    attributionText: 'Noto Emoji 3D by Google LLC. Copyright 2013 Google LLC. Licensed under the SIL Open Font License, Version 1.1.',
    subjectRights: 'none',
    rightsNotes: '512px Noto Emoji 3D PNG.',
  };

  const result = await lintMashupManifest(manifest, { checkFiles: false });
  assert.equal(result.ok, true, problemsText(result));
});

test('pof-original sources must keep the pof-original licenseType', async () => {
  const manifest = clone(buildFixtureManifest({
    subjects: 1,
    containers: 0,
    headwear: 0,
    held: 0,
    backgrounds: 0,
  }));
  manifest.entries[0].source.licenseType = 'cc0';

  const result = await lintMashupManifest(manifest, { checkFiles: false });
  assert.equal(result.ok, false);
  assertIncludes(result, 'pof-original sources must use licenseType "pof-original"');
});

test('rejects a broken container, anchor, scene phrase, and normality', async () => {
  const manifest = clone(buildFixtureManifest({
    subjects: 1,
    containers: 1,
    headwear: 0,
    held: 0,
    backgrounds: 1,
  }));
  const container = manifest.entries.find((entry) => entry.slot === 'container');
  delete container.relation;
  container.holds = ['huge'];
  const subject = manifest.entries.find((entry) => entry.slot === 'subject');
  subject.anchors.head = { x: 1.4, y: 0.1 };
  subject.normality = 7;
  const background = manifest.entries.find((entry) => entry.slot === 'background');
  background.scenePhrase = 'the Moon';

  const result = await lintMashupManifest(manifest, { checkFiles: false });
  assert.equal(result.ok, false);
  assertIncludes(result, 'missing relation');
  assertIncludes(result, 'holds must be a non-empty subset');
  assertIncludes(result, 'anchors.head must be a point');
  assertIncludes(result, 'scenePhrase must start with');
  assertIncludes(result, 'normality must be an integer 0-3');
});

test('file checks flag dimensions, alpha, missing files, front-layer size, and record dims', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pof-mashup-files-'));
  try {
    const manifest = buildFixtureManifest({
      id: 'filecheck',
      subjects: 1,
      containers: 1,
      headwear: 1,
      held: 1,
      backgrounds: 1,
    });
    const layersDir = path.join(
      tmp,
      'public',
      'assets',
      'graphic-packs',
      'mashup',
      'filecheck',
      'layers',
    );
    mkdirSync(layersDir, { recursive: true });
    await writeNoiseJpeg(path.join(layersDir, 'bg-fx-01.jpg'), 800, 600);
    await writeNoisePng(path.join(layersDir, 'sb-fx-01.png'), 512, 512, { alpha: false });
    await writeNoisePng(path.join(layersDir, 'hw-fx-01.png'), 200, 180, { alpha: true });
    await writeNoisePng(path.join(layersDir, 'ct-fx-01.png'), 512, 512, { alpha: true });
    await writeNoisePng(path.join(layersDir, 'ct-fx-01-front.png'), 520, 512, { alpha: true });
    const container = manifest.entries.find((entry) => entry.slot === 'container');
    container.frontFile = 'layers/ct-fx-01-front.png';

    const result = await lintMashupManifest(manifest, { repoRoot: tmp, checkFiles: true });
    assert.equal(result.ok, false);
    assertIncludes(result, 'background width below 1024');
    assertIncludes(result, 'no alpha');
    assertIncludes(result, 'long side below 512');
    assertIncludes(result, 'file missing');
    assertIncludes(result, 'front layer size mismatch');
    assert.equal(result.dimsByEntryId['bg-fx-01'].width, 800);
    assert.equal(result.dimsByEntryId['bg-fx-01'].height, 600);
    assert.equal(typeof result.dimsByEntryId['sb-fx-01'].width, 'number');
    assert.equal(typeof result.dimsByEntryId['sb-fx-01'].height, 'number');
    assert.equal(result.dimsByEntryId['hd-fx-01'], undefined);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('findMashupManifestFiles returns [] then 1', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pof-mashup-find-'));
  try {
    assert.deepEqual(findMashupManifestFiles(tmp), []);
    const packDir = path.join(tmp, 'public', 'assets', 'graphic-packs', 'mashup', 'one');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(path.join(packDir, 'manifest.json'), '{}\n');
    const found = findMashupManifestFiles(tmp);
    assert.equal(found.length, 1);
    assert.equal(path.basename(found[0]), 'manifest.json');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
