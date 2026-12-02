import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId } from '../../src/prompts/promptId.js';
import { BLOCK_GAMES, isPromptBlocked, pickPrompt } from '../../src/prompts/promptPicker.js';
import { createPromptHistoryStore } from '../../src/prompts/promptHistoryStore.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('200 simulated games never repeat inside the block window and report coverage', () => {
  const pool = buildDefaultHotSeatCategories()
    .flatMap((category) => (category.prompts || [])
      .filter((prompt) => !prompt.adultOnly)
      .map((prompt) => ({ id: makePromptId(category.id, prompt), prompt, categoryId: category.id })));
  assert.ok(pool.length > 20, 'simulation must run on the real pack pool, not the legacy 20');

  const storage = {
    data: new Map(),
    getItem(key) { return this.data.get(key) ?? null; },
    setItem(key, value) { this.data.set(key, String(value)); },
    removeItem(key) { this.data.delete(key); },
  };
  const historyStore = createPromptHistoryStore({ storage, now: () => 1 });
  const rng = mulberry32(20261127);
  const usedIds = new Set();
  const games = 200;
  const roundsPerGame = 8;
  let repeatsInWindow = 0;

  for (let game = 0; game < games; game += 1) {
    historyStore.beginGame();
    const currentGameIndex = historyStore.getCurrentGameIndex();
    const seenThisGame = new Set();
    for (let round = 0; round < roundsPerGame; round += 1) {
      const picked = pickPrompt({
        pool,
        history: historyStore.getHistoryMap(),
        currentGameIndex,
        rng,
      });
      assert.ok(picked, 'picker must always return a prompt for a non-empty pool');
      const record = historyStore.getHistoryMap()[picked.id];
      if (record && isPromptBlocked(record.gameIndex, currentGameIndex, BLOCK_GAMES)) {
        repeatsInWindow += 1;
      }
      if (seenThisGame.has(picked.id)) repeatsInWindow += 1;
      historyStore.recordSeen(picked.id, { now: game * roundsPerGame + round + 1 });
      seenThisGame.add(picked.id);
      usedIds.add(picked.id);
    }
  }

  const coverage = usedIds.size / pool.length;
  console.log(`simulation coverage: ${usedIds.size}/${pool.length} (${(coverage * 100).toFixed(1)}%)`);
  assert.equal(repeatsInWindow, 0);
  assert.ok(usedIds.size > 20, 'coverage must extend beyond the legacy 20-prompt set');
});