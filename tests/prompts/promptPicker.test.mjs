import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_GAMES,
  UNSEEN_WEIGHT,
  SEEN_WEIGHT,
  isPromptBlocked,
  pickPrompt,
} from '../../src/prompts/promptPicker.js';

function item(id) {
  return { id, prompt: { hint: id, main: id, imposter: `${id}-decoy` } };
}

test('constants match the approved starting values', () => {
  assert.equal(BLOCK_GAMES, 2);
  assert.equal(UNSEEN_WEIGHT, 3);
  assert.equal(SEEN_WEIGHT, 1);
});

test('block window excludes the current game and the previous game only', () => {
  assert.equal(isPromptBlocked(5, 5), true);
  assert.equal(isPromptBlocked(4, 5), true);
  assert.equal(isPromptBlocked(3, 5), false);
  assert.equal(isPromptBlocked(1, 5), false);
});

test('pickPrompt returns null for an empty pool and does not throw', () => {
  assert.equal(pickPrompt({ pool: [], history: {}, currentGameIndex: 1 }), null);
  assert.equal(pickPrompt({ pool: null, history: {}, currentGameIndex: 1 }), null);
});

test('pickPrompt never returns a prompt seen inside the block window when another remains', () => {
  const pool = [item('sports:00000001'), item('sports:00000002')];
  const history = {
    'sports:00000001': { gameIndex: 4, seenAt: 1 },
  };
  const picked = pickPrompt({
    pool,
    history,
    currentGameIndex: 5,
    rng: () => 0,
  });
  assert.equal(picked.id, 'sports:00000002');
});

test('unknown history IDs are ignored', () => {
  const pool = [item('sports:00000001')];
  const history = { 'food:ffffffff': { gameIndex: 5, seenAt: 1 } };
  const picked = pickPrompt({ pool, history, currentGameIndex: 5, rng: () => 0 });
  assert.equal(picked.id, 'sports:00000001');
});

test('when every prompt is blocked, pickPrompt returns the one seen longest ago', () => {
  const pool = [item('sports:00000001'), item('sports:00000002'), item('sports:00000003')];
  const history = {
    'sports:00000001': { gameIndex: 5, seenAt: 30 },
    'sports:00000002': { gameIndex: 4, seenAt: 10 },
    'sports:00000003': { gameIndex: 5, seenAt: 20 },
  };
  const picked = pickPrompt({ pool, history, currentGameIndex: 5, rng: () => 0.99 });
  assert.equal(picked.id, 'sports:00000002');
});

test('over many seeded picks, unseen prompts appear about three times as often as seen ones', () => {
  const unseen = item('sports:0000000a');
  const seen = item('sports:0000000b');
  const pool = [unseen, seen];
  const history = { 'sports:0000000b': { gameIndex: 1, seenAt: 1 } };
  const currentGameIndex = 10;
  const counts = { 'sports:0000000a': 0, 'sports:0000000b': 0 };
  let seed = 0x12345678;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const iterations = 10000;
  for (let i = 0; i < iterations; i += 1) {
    const picked = pickPrompt({ pool, history, currentGameIndex, rng });
    counts[picked.id] += 1;
  }
  const ratio = counts['sports:0000000a'] / counts['sports:0000000b'];
  assert.ok(ratio > 2.5 && ratio < 3.5, `expected ~3:1 unseen:seen, got ${ratio}`);
});