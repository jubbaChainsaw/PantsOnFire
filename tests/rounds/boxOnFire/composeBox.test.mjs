import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import {
  TINTS, layersClash, containerFits, composeBox, toBox, absurdityScore, sharedLayerCount, comboHasClash,
} from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);

test('six tints with CSS filters', () => {
  assert.deepEqual(TINTS.map((t) => t.id), ['purple', 'golden', 'neon-green', 'pink', 'blue', 'silver']);
  assert.ok(TINTS.every((t) => typeof t.filter === 'string' && t.filter.length > 0));
});

test('clash and fit helpers', () => {
  assert.equal(layersClash({ tags: ['animal'], incompatibleTags: ['hot'] }, { tags: ['hot'], incompatibleTags: [] }), true);
  assert.equal(layersClash({ tags: ['hot'] }, { tags: [], incompatibleTags: ['hot'] }), true);
  assert.equal(layersClash({ tags: [] }, { tags: [] }), false);
  assert.equal(containerFits({ holds: ['small'] }, { sizeClass: 'large' }), false);
  assert.equal(containerFits({ holds: ['small', 'large'] }, { sizeClass: 'large' }), true);
});

test('composeBox is deterministic and always has at least one extra', () => {
  for (let seed = 1; seed <= 500; seed += 1) {
    const a = composeBox({ pool, rng: createSeededRng(seed) });
    const b = composeBox({ pool, rng: createSeededRng(seed) });
    assert.deepEqual(a, b);
    assert.ok(a.headwear || a.held, `seed ${seed} has no extra`);
    assert.equal(comboHasClash(a), false, `seed ${seed} clashes`);
  }
});

test('animals never land in the hot container across 10,000 draws', () => {
  const rng = createSeededRng(99);
  for (let i = 0; i < 10000; i += 1) {
    const combo = composeBox({ pool, rng });
    if (combo.subject.tags.includes('animal')) assert.notEqual(combo.container.entryId, 'ct-fx-01');
  }
});

test('usedSubjectIds are avoided while fresh subjects remain', () => {
  const used = new Set(pool.subject.slice(0, 13).map((s) => s.entryId));
  const combo = composeBox({ pool, rng: createSeededRng(5), usedSubjectIds: used });
  assert.equal(combo.subject.entryId, 'sb-fx-14');
});

test('tint and extras rates are roughly as specified', () => {
  const rng = createSeededRng(2026);
  let tinted = 0; let both = 0;
  const n = 4000;
  for (let i = 0; i < n; i += 1) {
    const combo = composeBox({ pool, rng });
    if (combo.tint) tinted += 1;
    if (combo.headwear && combo.held) both += 1;
  }
  assert.ok(Math.abs(tinted / n - 0.35) < 0.04, `tint rate ${tinted / n}`);
  assert.ok(Math.abs(both / n - 0.49) < 0.05, `both-extras rate ${both / n}`);
});

test('toBox builds caption, ids and render data', () => {
  const combo = composeBox({ pool, rng: createSeededRng(11) });
  const box = toBox(combo);
  assert.equal(box.empty, false);
  assert.equal(box.layers.subject, combo.subject.entryId);
  assert.match(box.caption, /^[A-Z].*\.$/);
  assert.equal(box.altText, box.caption);
  assert.ok(box.layerHistoryIds.every((id) => /^box-layer:[0-9a-f]{8}$/.test(id)));
  assert.equal(box.layerHistoryIds.length, [combo.headwear, combo.held].filter(Boolean).length + 3);
  assert.equal(box.render.subject.src, combo.subject.src);
  assert.deepEqual(box.render.subject.anchors, combo.subject.anchors);
  assert.equal(box.render.tintFilter, combo.tint ? combo.tint.filter : null);
  assert.deepEqual(JSON.parse(JSON.stringify(box)), box, 'box must be JSON-safe for the server');
});

test('absurdity and shared-layer helpers', () => {
  const base = { background: { entryId: 'bg', normality: 3 }, container: { entryId: 'ct', normality: 3 }, subject: { entryId: 'sb', normality: 3 }, headwear: null, held: { entryId: 'hd', normality: 3 }, tint: null };
  assert.equal(absurdityScore(base), 1);
  assert.equal(absurdityScore({ ...base, tint: TINTS[0], subject: { entryId: 'sb', normality: 0 } }), 3);
  assert.equal(sharedLayerCount(base, { ...base, subject: { entryId: 'other' } }), 3);
  assert.equal(sharedLayerCount(base, { background: { entryId: 'x' }, container: { entryId: 'y' }, subject: { entryId: 'z' }, headwear: null, held: null }), 0);
});
