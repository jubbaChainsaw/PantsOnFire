import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool, LAYER_SLOTS } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes, sharedLayerCount, comboHasClash } from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const byEntryId = new Map(LAYER_SLOTS.flatMap((slot) => pool[slot].map((layer) => [layer.entryId, layer])));
const asCombo = (box) => Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, box.layers[slot] ? byEntryId.get(box.layers[slot]) : null]));

function simulate(playerCount, games) {
  const playerIds = Array.from({ length: playerCount }, (_, i) => `p${i + 1}`);
  const history = {};
  const used = new Set();
  let pairs = 0; let overlapping = 0;
  for (let game = 1; game <= games; game += 1) {
    const rng = createSeededRng(game * 7919);
    const boxes = Object.values(generateBoxes({ layers: pool, playerIds, liarIds: ['p1'], history, currentGameIndex: game, rng })).filter((b) => !b.empty);
    const subjects = boxes.map((b) => b.layers.subject);
    assert.equal(new Set(subjects).size, subjects.length, `game ${game}: repeated subject`);
    boxes.forEach((box, i) => {
      assert.equal(comboHasClash(asCombo(box)), false, `game ${game}: clash`);
      for (const id of Object.values(box.layers).filter(Boolean)) used.add(id);
      for (let j = i + 1; j < boxes.length; j += 1) {
        pairs += 1;
        if (sharedLayerCount(asCombo(box), asCombo(boxes[j])) > 1) overlapping += 1;
      }
      box.layerHistoryIds.forEach((id, k) => { history[id] = { gameIndex: game, seenAt: game * 100 + k }; });
    });
  }
  return { coverage: used.size / byEntryId.size, overlapRate: overlapping / pairs };
}

test('6-player games over 200 games: full coverage, no overlapping pairs', () => {
  const { coverage, overlapRate } = simulate(6, 200);
  assert.equal(coverage, 1);
  assert.equal(overlapRate, 0);
});

test('12-player games over 200 games: full coverage, overlap under 5%', () => {
  const { coverage, overlapRate } = simulate(12, 200);
  console.log(`[box-on-fire simulation] 12 players overlap rate ${(overlapRate * 100).toFixed(2)}%`);
  assert.equal(coverage, 1);
  assert.ok(overlapRate < 0.05, `overlap rate ${overlapRate}`);
});
