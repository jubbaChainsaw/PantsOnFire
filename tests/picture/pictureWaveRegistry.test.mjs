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
