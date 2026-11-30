import test from 'node:test';
import assert from 'node:assert/strict';
import { caughtLiarIds } from '../../src/game/caughtLiars.js';

const players = [
  { id: 'a' },
  { id: 'b' },
  { id: 'c' },
];

test('a seated liar who ties for the most votes is caught', () => {
  const caught = caughtLiarIds({
    players,
    liarIds: ['a'],
    tally: { a: 2, b: 1 },
  });
  assert.deepEqual(caught, ['a']);
});

test('a seated liar who is not top of the tally is not caught', () => {
  const caught = caughtLiarIds({
    players,
    liarIds: ['a'],
    tally: { b: 2, a: 1 },
  });
  assert.deepEqual(caught, []);
});

test('two seated liars are caught only when each ties for the top vote', () => {
  const both = caughtLiarIds({
    players: [...players, { id: 'd' }],
    liarIds: ['a', 'b'],
    tally: { a: 2, b: 2, c: 1 },
  });
  assert.deepEqual(both, ['a', 'b']);

  const one = caughtLiarIds({
    players: [...players, { id: 'd' }],
    liarIds: ['a', 'b'],
    tally: { a: 3, b: 1 },
  });
  assert.deepEqual(one, ['a']);
});

test('a liar who has left is caught without a vote so the rest of the room can still finish the round', () => {
  const caught = caughtLiarIds({
    players: [{ id: 'b' }, { id: 'c' }],
    liarIds: ['a'],
    tally: { b: 1 },
  });
  assert.deepEqual(caught, ['a']);
});

test('a departed liar is caught and a seated liar is caught only with the top vote', () => {
  const both = caughtLiarIds({
    players: [{ id: 'b' }, { id: 'c' }, { id: 'd' }],
    liarIds: ['a', 'b'],
    tally: { b: 2, c: 1 },
  });
  assert.deepEqual(both, ['a', 'b']);

  const leaverOnly = caughtLiarIds({
    players: [{ id: 'b' }, { id: 'c' }, { id: 'd' }],
    liarIds: ['a', 'b'],
    tally: { c: 2, b: 1 },
  });
  assert.deepEqual(leaverOnly, ['a']);
});

test('zero votes do not catch a liar who is still seated', () => {
  const caught = caughtLiarIds({
    players,
    liarIds: ['a'],
    tally: {},
  });
  assert.deepEqual(caught, []);
});
