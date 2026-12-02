import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import {
  pickBoxLiarCount, getLiarCountHint, assignBoxLiars, makeDeclareOrder, maxLiarsFor,
} from '../../../src/rounds/boxOnFire/pickBoxLiarCount.js';

test('3-6 players always get one liar', () => {
  const rng = createSeededRng(1);
  for (let n = 3; n <= 6; n += 1) {
    for (let i = 0; i < 1000; i += 1) assert.equal(pickBoxLiarCount({ playerCount: n, rng }), 1);
  }
});

test('7-12 players get two liars about 40% of the time', () => {
  const rng = createSeededRng(2);
  for (let n = 7; n <= 12; n += 1) {
    let twos = 0;
    for (let i = 0; i < 4000; i += 1) {
      const count = pickBoxLiarCount({ playerCount: n, rng });
      assert.ok(count === 1 || count === 2);
      if (count === 2) twos += 1;
    }
    assert.ok(Math.abs(twos / 4000 - 0.4) < 0.03, `${n} players: ${twos / 4000}`);
  }
});

test('host liar count of 2+ wins and is clamped to floor(n/2)', () => {
  const rng = createSeededRng(3);
  assert.equal(pickBoxLiarCount({ playerCount: 8, hostLiarCount: 3, rng }), 3);
  assert.equal(pickBoxLiarCount({ playerCount: 6, hostLiarCount: 9, rng }), 3);
  assert.equal(pickBoxLiarCount({ playerCount: 3, hostLiarCount: 2, rng }), 1);
  assert.equal(maxLiarsFor(12), 6);
});

test('hint keeps the count secret in big lobbies', () => {
  assert.equal(getLiarCountHint({ playerCount: 5 }), 'one');
  assert.equal(getLiarCountHint({ playerCount: 7 }), 'maybe-two');
  assert.equal(getLiarCountHint({ playerCount: 12, hostLiarCount: 1 }), 'maybe-two');
  assert.equal(getLiarCountHint({ playerCount: 8, hostLiarCount: 2 }), 'host-set');
});

test('assignment and declare order are seeded permutations', () => {
  const playerIds = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const liars = assignBoxLiars({ playerIds, liarCount: 2, rng: createSeededRng(9) });
  assert.deepEqual(liars, assignBoxLiars({ playerIds, liarCount: 2, rng: createSeededRng(9) }));
  assert.equal(new Set(liars).size, 2);
  const order = makeDeclareOrder({ playerIds, rng: createSeededRng(9) });
  assert.deepEqual([...order].sort(), playerIds);
});
