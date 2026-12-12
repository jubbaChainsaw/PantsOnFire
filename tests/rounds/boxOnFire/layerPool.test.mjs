import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import {
  buildLayerPool, isBoxOnFireAvailable, MIN_LAYERS_FOR_LAUNCH, BOX_ON_FIRE_AVAILABLE,
  BOX_ON_FIRE_POOL, selectBoxOnFirePool,
} from '../../../src/rounds/boxOnFire/layerPool.js';
import { ROUND_TYPES, PASS_THE_PHONE_ROUND_TYPES } from '../../../src/data/roundTypes.js';
import { MASHUP_LAYER_MANIFESTS } from '../../../src/data/generatedMashupLayerManifests.js';

test('pool groups by slot, resolves src and history ids, sorted', () => {
  const pool = buildLayerPool([buildFixtureManifest()]);
  assert.equal(pool.subject.length, 14);
  const first = pool.subject[0];
  assert.equal(first.entryId, 'sb-fx-01');
  assert.equal(first.src, '/assets/graphic-packs/mashup/mashup-fixture/layers/sb-fx-01.png');
  assert.match(first.id, /^box-layer:[0-9a-f]{8}$/);
  assert.equal(first.id, first.historyId);
  assert.equal(first.packId, 'mashup-fixture');
});

test('disabled packs, wrong categories, adult-only and duplicate ids are skipped', () => {
  const adult = buildFixtureManifest({ id: 'mashup-adult' });
  adult.entries = adult.entries.map((entry) => ({ ...entry, entryId: entry.entryId.replace('-fx-', '-ad-'), adultOnly: true }));
  const manifests = [buildFixtureManifest(), buildFixtureManifest({ id: 'mashup-off', enabled: false }), { ...buildFixtureManifest({ id: 'pic' }), category: 'picture' }, adult, buildFixtureManifest({ id: 'dupe' })];
  assert.equal(buildLayerPool(manifests).subject.length, 14);
  assert.equal(buildLayerPool(manifests, { adultMode: true }).subject.length, 28);
});

test('availability needs every slot minimum', () => {
  assert.deepEqual(MIN_LAYERS_FOR_LAUNCH, { background: 4, container: 6, subject: 12, headwear: 6, held: 6 });
  assert.equal(isBoxOnFireAvailable(buildLayerPool([buildFixtureManifest()])), true);
  assert.equal(isBoxOnFireAvailable(buildLayerPool([buildFixtureManifest({ subjects: 11 })])), false);
  assert.equal(isBoxOnFireAvailable(buildLayerPool([])), false);
});

test('boxonfire is registered and gated by shipped layers', () => {
  const roundType = ROUND_TYPES.boxonfire;
  assert.equal(roundType.name, 'Liar Liar, Box on Fire');
  assert.equal(roundType.tagline, 'Open your box. Tell the truth, or set it alight.');
  assert.equal(roundType.onlineOnly, false);
  assert.equal(roundType.logoSrc, '/assets/images/round-types/boxonfire-logo.svg');
  assert.equal(roundType.passThePhoneReady, BOX_ON_FIRE_AVAILABLE);
  assert.equal(BOX_ON_FIRE_AVAILABLE, isBoxOnFireAvailable(buildLayerPool(MASHUP_LAYER_MANIFESTS)));
  assert.equal(PASS_THE_PHONE_ROUND_TYPES.some((t) => t.id === 'boxonfire'), BOX_ON_FIRE_AVAILABLE);
});

test('adult mode off reuses the filtered launch pool', () => {
  assert.equal(selectBoxOnFirePool(false), BOX_ON_FIRE_POOL);
  const adultPool = selectBoxOnFirePool(true);
  for (const slot of Object.keys(BOX_ON_FIRE_POOL)) {
    assert.equal(BOX_ON_FIRE_POOL[slot].some((entry) => entry.adultOnly), false);
    assert.ok(adultPool[slot].length >= BOX_ON_FIRE_POOL[slot].length);
  }
});
