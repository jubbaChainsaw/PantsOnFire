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
  }
});