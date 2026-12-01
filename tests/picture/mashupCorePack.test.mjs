import test from 'node:test';
import assert from 'node:assert/strict';
import { MASHUP_LAYER_MANIFESTS } from '../../src/data/generatedMashupLayerManifests.js';
import { buildLayerPool, isBoxOnFireAvailable } from '../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes } from '../../src/rounds/boxOnFire/mashupGenerator.js';

const pack = MASHUP_LAYER_MANIFESTS.find((m) => m.id === 'mashup-core-v1');

test('mashup-core-v1 ships 96 image layers in the planned slot counts', () => {
  assert.ok(pack, 'pack not synced');
  const counts = {};
  for (const entry of pack.entries) counts[entry.slot] = (counts[entry.slot] || 0) + 1;
  assert.deepEqual(counts, { background: 12, container: 20, subject: 30, headwear: 20, held: 20 });
  assert.ok(pack.entries.every((e) => Number.isInteger(e.width) && Number.isInteger(e.height)));
});

test('licences: free or POF-original only, no CC BY-SA, no people', () => {
  const allowed = new Set(['cc0', 'public-domain', 'cc-by', 'pexels', 'pixabay', 'unsplash', 'nasa', 'smithsonian-cc0', 'pof-original']);
  for (const entry of pack.entries) {
    assert.ok(allowed.has(entry.source.licenseType), `${entry.entryId}: ${entry.source.licenseType}`);
    assert.equal(entry.source.subjectRights, 'none');
  }
});

test('every launch layer is POF-original illustrated art', () => {
  assert.ok(pack.entries.length >= 102);
  for (const entry of pack.entries) {
    assert.equal(entry.source.licenseType, 'pof-original', entry.entryId);
    assert.equal(entry.source.provider, 'pof-original', entry.entryId);
    assert.equal(entry.source.attributionRequired, false, entry.entryId);
  }
});

test('the round switches on and survives 12-player lobbies', () => {
  const pool = buildLayerPool(MASHUP_LAYER_MANIFESTS);
  assert.equal(isBoxOnFireAvailable(pool), true);
  const playerIds = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
  for (let seed = 1; seed <= 100; seed += 1) {
    const boxes = generateBoxes({ layers: pool, playerIds, liarIds: ['p1', 'p2'], rng: createSeededRng(seed) });
    const subjects = Object.values(boxes).filter((b) => !b.empty).map((b) => b.layers.subject);
    assert.equal(new Set(subjects).size, 10);
  }
});
