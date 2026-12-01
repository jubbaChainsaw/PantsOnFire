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

test('licences: Noto OFL or POF-original only, no CC BY-SA, no people', () => {
  const allowed = new Set(['ofl-1.1', 'pof-original']);
  for (const entry of pack.entries) {
    assert.ok(allowed.has(entry.source.licenseType), `${entry.entryId}: ${entry.source.licenseType}`);
    assert.notEqual(entry.source.licenseType, 'cc-by-sa', entry.entryId);
    assert.equal(entry.source.subjectRights, 'none');
  }
});

test('foreground layers are Noto Emoji 3D and backgrounds stay POF-original', () => {
  assert.ok(pack.entries.length >= 102);
  for (const entry of pack.entries) {
    if (entry.slot === 'background') {
      assert.equal(entry.source.licenseType, 'pof-original', entry.entryId);
      assert.equal(entry.source.provider, 'pof-original', entry.entryId);
      assert.equal(entry.source.attributionRequired, false, entry.entryId);
    } else {
      assert.equal(entry.source.licenseType, 'ofl-1.1', entry.entryId);
      assert.equal(entry.source.provider, 'noto-emoji', entry.entryId);
      assert.equal(entry.source.contributor, 'Google LLC', entry.entryId);
      assert.equal(entry.source.attributionRequired, true, entry.entryId);
      assert.match(entry.file, /emoji_u[0-9a-f_]+\.png$/, entry.entryId);
    }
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
