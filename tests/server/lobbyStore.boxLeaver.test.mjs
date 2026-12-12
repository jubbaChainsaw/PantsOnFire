import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot, applyBoxLeaver } from '../../server/storage/lobbyStore.js';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';

const HOUR_MS = 1000 * 60 * 60;

async function startBoxLobby(playerCount) {
  const store = createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS, mashupLayerManifests: [buildFixtureManifest()] });
  const created = await store.createLobby({ hostName: 'Hosty', hostPlayer: { name: 'Hosty', clientId: 'client-host' }, settings: { roundTypeIds: ['boxonfire'] } });
  const code = created.lobby.code;
  const members = [{ player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' }];
  for (let i = 2; i <= playerCount; i += 1) {
    const joined = await store.upsertPlayer(code, { name: `Player ${i}`, clientId: `client-${i}` });
    members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: `client-${i}` });
  }
  for (const member of members) {
    const ready = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    member.sessionToken = ready.sessionToken;
  }
  const started = await store.startLobby(code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  const configured = await store.configureOnlineRound(code, members[0].clientId, started.sessionToken, {});
  assert.equal(configured.error, undefined, configured.error);
  return { store, code, round: configured.lobby.activeRound };
}

test('the only liar leaving voids the round with no points', async () => {
  const { store, code, round } = await startBoxLobby(5);
  const liarId = round.imposterIds[0];
  const before = (await store.getLobby(code)).players.map((p) => p.score || 0);
  const { lobby } = await store.removePlayer(code, liarId, { trusted: true });
  const active = lobby.activeRound;
  assert.equal(active.phase, 'liar-reveal');
  assert.equal(active.voided, true);
  assert.equal(active.voidReason, 'liar-left');
  assert.deepEqual(active.imposterIds, []);
  assert.equal(active.resolution.voided, true);
  assert.deepEqual(lobby.players.map((p) => p.score || 0), before.slice(0, lobby.players.length));
  assert.equal(toClientSnapshot(lobby).activeRound.voided, true);
  await store.shutdown();
});

test('a truth-teller leaving keeps the round going', async () => {
  const { store, code, round } = await startBoxLobby(5);
  const truthId = Object.keys(round.boxesByPlayerId).find((id) => !round.imposterIds.includes(id) && id !== round.chooserId);
  const { lobby } = await store.removePlayer(code, truthId, { trusted: true });
  assert.equal(lobby.activeRound.phase, 'host-intro');
  assert.equal(lobby.activeRound.voided, undefined);
  assert.equal(truthId in lobby.activeRound.boxesByPlayerId, false);
  assert.equal(lobby.activeRound.declareOrder.includes(truthId), false);
  await store.shutdown();
});

test('applyBoxLeaver: one of two liars leaving continues; other round types untouched', () => {
  const twoLiars = { roundTypeId: 'boxonfire', phase: 'discussion', imposterIds: ['a', 'b'], boxesByPlayerId: { a: { empty: true }, b: { empty: true }, c: {} }, promptsByPlayerId: { a: 'x', b: 'x', c: 'y' }, declareOrder: ['c', 'a', 'b'] };
  assert.deepEqual(applyBoxLeaver(twoLiars, 'a'), { voided: false });
  assert.deepEqual(twoLiars.imposterIds, ['b']);
  assert.deepEqual(twoLiars.declareOrder, ['c', 'b']);
  const hotSeat = { roundTypeId: 'prompt', phase: 'discussion', imposterIds: ['a'] };
  assert.deepEqual(applyBoxLeaver(hotSeat, 'a'), { voided: false });
  assert.deepEqual(hotSeat.imposterIds, ['a']);
  const revealed = { roundTypeId: 'boxonfire', phase: 'results', imposterIds: ['a'], boxesByPlayerId: {}, declareOrder: [] };
  assert.deepEqual(applyBoxLeaver(revealed, 'a'), { voided: false });
  assert.deepEqual(revealed.imposterIds, ['a']);
});
