import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRng, rngInt, rngChance, rngShuffle, makeClientRoundSeed,
} from '../../../src/rounds/boxOnFire/seededRng.js';

const take = (rng, n) => Array.from({ length: n }, () => rng());

test('same seed gives the same sequence', () => {
  assert.deepEqual(take(createSeededRng(42), 5), take(createSeededRng(42), 5));
});

test('different seeds give different sequences, including seed 0', () => {
  assert.notDeepEqual(take(createSeededRng(1), 5), take(createSeededRng(2), 5));
  const zero = take(createSeededRng(0), 5);
  assert.equal(new Set(zero).size, 5);
});

test('values stay in [0, 1)', () => {
  const rng = createSeededRng(7);
  for (let i = 0; i < 5000; i += 1) {
    const v = rng();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('rngInt, rngChance and rngShuffle are bounded and deterministic', () => {
  const rng = createSeededRng(9);
  for (let i = 0; i < 1000; i += 1) {
    const n = rngInt(rng, 6);
    assert.ok(Number.isInteger(n) && n >= 0 && n < 6);
  }
  assert.equal(rngInt(rng, 0), 0);
  assert.equal(typeof rngChance(rng, 0.5), 'boolean');
  const items = ['a', 'b', 'c', 'd', 'e'];
  const one = rngShuffle(createSeededRng(3), items);
  const two = rngShuffle(createSeededRng(3), items);
  assert.deepEqual(one, two);
  assert.deepEqual([...one].sort(), items);
  assert.deepEqual(items, ['a', 'b', 'c', 'd', 'e'], 'input must not be mutated');
});

test('makeClientRoundSeed uses crypto.getRandomValues when present', () => {
  const fake = { getRandomValues: (arr) => { arr[0] = 123456789; return arr; } };
  assert.equal(makeClientRoundSeed(fake), 123456789);
  const fallback = makeClientRoundSeed(null);
  assert.ok(Number.isInteger(fallback) && fallback >= 0 && fallback <= 0xffffffff);
});
