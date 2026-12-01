import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes, scanFallbackCombo, absurdityScore, sharedLayerCount } from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

test('liars get empty boxes, everyone else a unique-subject box', () => {
  const boxes = generateBoxes({ layers: pool, playerIds: ids(12), liarIds: ['p3', 'p9'], rng: createSeededRng(1) });
  assert.deepEqual(boxes.p3, { empty: true });
  assert.deepEqual(boxes.p9, { empty: true });
  const subjects = Object.values(boxes).filter((b) => !b.empty).map((b) => b.layers.subject);
  assert.equal(subjects.length, 10);
  assert.equal(new Set(subjects).size, 10);
});

test('same seed, same boxes; history is not mutated', () => {
  const history = { 'box-layer:00000000': { gameIndex: 1, seenAt: 1 } };
  const snapshot = JSON.stringify(history);
  const a = generateBoxes({ layers: pool, playerIds: ids(6), liarIds: ['p2'], history, currentGameIndex: 3, rng: createSeededRng(77) });
  const b = generateBoxes({ layers: pool, playerIds: ids(6), liarIds: ['p2'], history, currentGameIndex: 3, rng: createSeededRng(77) });
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(history), snapshot);
});

test('blocked layers are skipped while alternatives remain (never-repeat)', () => {
  const keep = new Set(['sb-fx-02', 'sb-fx-04']);
  const history = {};
  for (const subject of pool.subject) if (!keep.has(subject.entryId)) history[subject.id] = { gameIndex: 4, seenAt: 1 };
  const boxes = generateBoxes({ layers: pool, playerIds: ['a', 'b', 'c'], liarIds: ['c'], history, currentGameIndex: 5, rng: createSeededRng(3) });
  const used = [boxes.a, boxes.b].flatMap((box) => [box.layers.subject, box.layers.companion].filter(Boolean));
  for (const id of keep) assert.ok(used.includes(id), `${id} was skipped for ${used.join(', ')}`);
});

test('when every subject is blocked the oldest is used', () => {
  const history = {};
  pool.subject.forEach((subject, index) => { history[subject.id] = { gameIndex: 4, seenAt: subject.entryId === 'sb-fx-07' ? 1 : 100 + index }; });
  const boxes = generateBoxes({ layers: pool, playerIds: ['a', 'b', 'c'], liarIds: ['b', 'c'], history, currentGameIndex: 5, rng: createSeededRng(8) });
  assert.equal(boxes.a.layers.subject, 'sb-fx-07');
});

test('absurdity floor holds for dull layers', () => {
  const dull = buildFixtureManifest();
  dull.entries = dull.entries.map((entry) => ({ ...entry, normality: 3 }));
  const dullPool = buildLayerPool([dull]);
  for (let seed = 1; seed <= 200; seed += 1) {
    const boxes = generateBoxes({ layers: dullPool, playerIds: ids(4), liarIds: ['p4'], rng: createSeededRng(seed) });
    for (const box of Object.values(boxes).filter((b) => !b.empty)) {
      const content = ['subject', 'companion', 'container', 'headwear', 'held'].filter((slot) => box.layers[slot]);
      assert.equal(content.length, 3, `seed ${seed}: ${content.join('+')}`);
      assert.equal(box.caption.includes(', in ') || box.caption.includes(', at ') || box.caption.includes(', on '), false);
    }
  }
});

test('scanFallbackCombo prefers unused subjects and low overlap, never throws', () => {
  const prior = [{ background: pool.background[0], container: pool.container[1], subject: pool.subject[0], headwear: pool.headwear[0], held: null, tint: null }];
  const combo = scanFallbackCombo({ pool, usedSubjectIds: new Set(['sb-fx-01']), priorCombos: prior });
  assert.notEqual(combo.subject.entryId, 'sb-fx-01');
  assert.ok(sharedLayerCount(prior[0], combo) <= 1);
  assert.ok(combo.headwear || combo.held);
  const tiny = buildLayerPool([buildFixtureManifest({ subjects: 1, containers: 1, headwear: 1, held: 1, backgrounds: 1 })]);
  assert.doesNotThrow(() => scanFallbackCombo({ pool: tiny, usedSubjectIds: new Set(['sb-fx-01']), priorCombos: prior }));
  assert.ok(absurdityScore(combo) >= 1);
});

test('an empty required slot is a programmer error', () => {
  const broken = { ...pool, background: [] };
  assert.throws(() => generateBoxes({ layers: broken, playerIds: ids(3), liarIds: ['p1'], rng: createSeededRng(1) }), /no background layers/);
});
