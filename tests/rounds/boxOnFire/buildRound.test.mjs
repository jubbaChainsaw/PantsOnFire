import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { buildBoxOnFireRound } from '../../../src/rounds/boxOnFire/buildBoxOnFireRound.js';
import { recordBoxHistory } from '../../../src/rounds/boxOnFire/recordBoxHistory.js';
import { createPromptHistoryStore } from '../../../src/prompts/promptHistoryStore.js';
import { EMPTY_BOX_PROMPT } from '../../../src/rounds/boxOnFire/boxOnFireCopy.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));

test('builds a complete deterministic round', () => {
  const a = buildBoxOnFireRound({ players: players(5), roundNumber: 2, seed: 1234, pool });
  const b = buildBoxOnFireRound({ players: players(5), roundNumber: 2, seed: 1234, pool });
  assert.deepEqual(a, b);
  assert.equal(a.roundTypeId, 'boxonfire');
  assert.equal(a.roundTypeName, 'Liar Liar, Box on Fire');
  assert.equal(a.categoryId, 'global');
  assert.equal(a.boxSeed, 1234);
  assert.equal(a.imposterIds.length, 1);
  assert.equal(a.liarCountHint, 'one');
  assert.match(a.promptKey, /^boxonfire:[0-9a-f]{8}$/);
  assert.equal(a.declareOrder.length, 5);
  for (const player of players(5)) {
    const box = a.boxesByPlayerId[player.id];
    const isLiar = a.imposterIds.includes(player.id);
    assert.equal(box.empty, isLiar);
    assert.equal(a.promptsByPlayerId[player.id], isLiar ? EMPTY_BOX_PROMPT : box.caption);
  }
  assert.ok(a.layerHistoryIds.length >= 4 * 4);
  assert.deepEqual(a.mediaByPlayerId, {});
});

test('returns null below 3 players or with an unavailable pool', () => {
  assert.equal(buildBoxOnFireRound({ players: players(2), seed: 1, pool }), null);
  assert.equal(buildBoxOnFireRound({ players: players(4), seed: 1, pool: buildLayerPool([]) }), null);
});

test('big lobbies use the secret hint; host override is honoured', () => {
  const round = buildBoxOnFireRound({ players: players(9), seed: 5, pool });
  assert.equal(round.liarCountHint, 'maybe-two');
  assert.ok([1, 2].includes(round.imposterIds.length));
  const hosted = buildBoxOnFireRound({ players: players(9), seed: 5, pool, hostLiarCount: 3 });
  assert.equal(hosted.imposterIds.length, 3);
  assert.equal(hosted.liarCountHint, 'host-set');
});

test('recordBoxHistory records only the round key and layer ids', () => {
  const store = createPromptHistoryStore({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
  store.beginGame();
  const round = buildBoxOnFireRound({ players: players(4), seed: 42, pool });
  const recorded = recordBoxHistory(store, round);
  const keys = Object.keys(store.getHistoryMap());
  assert.deepEqual(keys.sort(), recorded.sort());
  assert.ok(keys.every((id) => id === round.promptKey || id.startsWith('box-layer:')));
  assert.equal(keys.length, round.layerHistoryIds.length + 1);
});
