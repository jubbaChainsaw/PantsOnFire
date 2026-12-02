import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInMemoryLobbyStore, toClientSnapshot, sanitizeRoundTypeIds, chooseServerRoundTypeId,
} from '../../server/storage/lobbyStore.js';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../src/rounds/boxOnFire/layerPool.js';
import { EMPTY_BOX_PROMPT } from '../../src/rounds/boxOnFire/boxOnFireCopy.js';

const HOUR_MS = 1000 * 60 * 60;
const SECRET_KEYS = ['boxesByPlayerId', 'layerHistoryIds', 'boxSeed', 'imposterIds', 'promptsByPlayerId'];

async function makeLobby({ playerCount = 4, settings = { roundTypeIds: ['boxonfire'] }, manifests = [buildFixtureManifest()] } = {}) {
  const store = createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS, mashupLayerManifests: manifests });
  const created = await store.createLobby({ hostName: 'Hosty', hostPlayer: { name: 'Hosty', clientId: 'client-host' }, settings });
  const code = created.lobby.code;
  const members = [{ player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' }];
  for (let i = 2; i <= playerCount; i += 1) {
    const joined = await store.upsertPlayer(code, { name: `Player ${i}`, clientId: `client-${i}` });
    members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: `client-${i}` });
  }
  for (const member of members) {
    const ready = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(ready.error, undefined, ready.error);
    member.sessionToken = ready.sessionToken;
  }
  const started = await store.startLobby(code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  members[0].sessionToken = started.sessionToken;
  // startLobby leaves a lobby-pending round; host configure builds it from lobby settings.
  const configured = await store.configureOnlineRound(code, members[0].clientId, members[0].sessionToken, {});
  assert.equal(configured.error, undefined, configured.error);
  members[0].sessionToken = configured.sessionToken;
  return { store, code, members, started: { ...started, lobby: configured.lobby } };
}

async function advance(store, code, member) {
  const result = await store.advanceRoundPhase(code, member.player.id, member.sessionToken);
  assert.equal(result.error, undefined, result.error);
  member.sessionToken = result.sessionToken;
  return result;
}

async function voteAll(store, code, members) {
  let last = null;
  for (const [index, member] of members.entries()) {
    const target = members[(index + 1) % members.length].player.id;
    last = await store.submitRoundVote(code, member.player.id, target, member.sessionToken);
    assert.equal(last.error, undefined, last.error);
    member.sessionToken = last.sessionToken;
  }
  return last;
}

test('settings: roundTypeIds sanitised, default Hot Seat', () => {
  assert.deepEqual(sanitizeRoundTypeIds(undefined), ['prompt']);
  assert.deepEqual(sanitizeRoundTypeIds([]), ['prompt']);
  assert.deepEqual(sanitizeRoundTypeIds(['boxonfire', 'video', 'nope', 'boxonfire']), ['boxonfire']);
  const pool = buildLayerPool([buildFixtureManifest()]);
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['prompt', 'boxonfire'] }, 1, pool), 'prompt');
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['prompt', 'boxonfire'] }, 2, pool), 'boxonfire');
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['boxonfire'] }, 1, buildLayerPool([])), 'prompt');
});

test('default lobbies still play Hot Seat', async () => {
  const { store, started } = await makeLobby({ settings: {} });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  assert.deepEqual(toClientSnapshot(started.lobby).settings.roundTypeIds, ['prompt']);
  await store.shutdown();
});

test('box rounds hide every secret from public snapshots before the reveal', async () => {
  const { store, code, members, started } = await makeLobby();
  const round = started.lobby.activeRound;
  assert.equal(round.roundTypeId, 'boxonfire');
  const publicRound = toClientSnapshot(started.lobby).activeRound;
  for (const key of SECRET_KEYS) assert.equal(key in publicRound, false, `${key} leaked`);
  assert.equal(publicRound.declareOrder.length, 4);
  assert.equal(publicRound.liarCountHint, 'one');
  const lobby = await store.getLobby(code);
  for (const id of round.layerHistoryIds) assert.ok(lobby.sessionPromptIds.includes(id));
  assert.ok(lobby.sessionPromptIds.includes(round.promptKey));
  await store.shutdown();
  void members;
});

test('each player privately gets only their own box', async () => {
  const { store, code, members, started } = await makeLobby();
  const liarIds = started.lobby.activeRound.imposterIds;
  for (const member of members) {
    const view = await store.getPlayerRoundView(code, member.player.id, member.sessionToken);
    assert.equal(view.error, undefined, view.error);
    const isLiar = liarIds.includes(member.player.id);
    assert.equal(view.round.box.empty, isLiar);
    assert.equal(view.round.prompt, isLiar ? EMPTY_BOX_PROMPT : view.round.box.caption);
    assert.equal(view.round.declareOrder.length, 4);
    assert.equal('boxesByPlayerId' in view.round, false);
  }
  await store.shutdown();
});

test('boxes are revealed after voting; the seed never is', async () => {
  const { store, code, members } = await makeLobby();
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  const voted = await voteAll(store, code, members);
  assert.equal(voted.round.phase, 'liar-reveal');
  const publicRound = toClientSnapshot(voted.lobby).activeRound;
  assert.equal(Object.keys(publicRound.boxesByPlayerId).length, 4);
  assert.ok(Array.isArray(publicRound.imposterIds));
  assert.equal('boxSeed' in publicRound, false);
  await store.shutdown();
});

test('mixed setting alternates Hot Seat and Box on Fire', async () => {
  const { store, code, members, started } = await makeLobby({ settings: { roundTypeIds: ['prompt', 'boxonfire'] } });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  // Hot Seat has an extra one-word phase before discussion.
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await voteAll(store, code, members);
  await advance(store, code, members[0]);
  const next = await store.createNextRound(code, members[0].clientId, members[0].sessionToken);
  assert.equal(next.error, undefined, next.error);
  members[0].sessionToken = next.sessionToken;
  const configuredNext = await store.configureOnlineRound(code, members[0].clientId, members[0].sessionToken, {});
  assert.equal(configuredNext.error, undefined, configuredNext.error);
  assert.equal(configuredNext.lobby.activeRound.roundTypeId, 'boxonfire');
  await store.shutdown();
});

test('box setting with no shipped layers falls back to Hot Seat', async () => {
  const { store, started } = await makeLobby({ manifests: [] });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  await store.shutdown();
});
