import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot } from '../../server/storage/lobbyStore.js';
import { BOX_ON_FIRE_ROUND_ID } from '../../src/rounds/boxOnFire.js';

const HOUR_MS = 1000 * 60 * 60;

function makeStore() {
  return createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS });
}

async function makeBoxLobby(store, playerCount = 4) {
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
    settings: { roundTypeId: BOX_ON_FIRE_ROUND_ID },
  });
  const code = created.lobby.code;
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
  ];
  for (let index = 1; index < playerCount; index += 1) {
    const joined = await store.upsertPlayer(code, {
      name: `Player ${index + 1}`,
      clientId: `client-${index + 1}`,
    });
    assert.equal(joined.error, undefined);
    members.push({
      player: joined.player,
      sessionToken: joined.sessionToken,
      clientId: `client-${index + 1}`,
    });
  }
  for (const member of members) {
    const ready = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(ready.error, undefined, `ready failed: ${ready.error}`);
    member.sessionToken = ready.sessionToken;
  }
  return { code, members };
}

test('online Box on Fire deals one shared box, an empty liar box, and hides the liar count', async () => {
  const store = makeStore();
  const { code, members } = await makeBoxLobby(store, 4);
  const host = members[0];
  const started = await store.startLobby(code, host.clientId, host.sessionToken);
  if (process.env.NODE_ENV === 'production') {
    assert.equal(started.error, 'round-type-unavailable');
    return;
  }
  assert.equal(started.error, undefined, `start failed: ${started.error}`);
  host.sessionToken = started.sessionToken;

  const lobby = await store.getLobby(code);
  const round = lobby.activeRound;
  assert.equal(round.roundTypeId, BOX_ON_FIRE_ROUND_ID);
  assert.equal(round.imposterIds.length, 1);
  assert.equal(Object.hasOwn(round, 'liarCount'), false);
  assert.equal(round.imposterPrompt, '');
  assert.match(round.commonPrompt, / \+ /);
  for (const player of lobby.players) {
    const prompt = round.promptsByPlayerId[player.id];
    if (round.imposterIds.includes(player.id)) {
      assert.equal(prompt, '');
    } else {
      assert.equal(prompt, round.commonPrompt);
    }
  }

  const snapshot = toClientSnapshot(lobby);
  assert.equal(snapshot.activeRound.imposterIds, undefined);
  assert.equal(snapshot.activeRound.commonPrompt, undefined);
  assert.equal(snapshot.activeRound.promptsByPlayerId, undefined);
  assert.equal(Object.hasOwn(snapshot.activeRound, 'liarCount'), false);

  const liarId = round.imposterIds[0];
  const liar = members.find((member) => member.player.id === liarId);
  const truth = members.find((member) => member.player.id !== liarId);
  const liarView = await store.getPlayerRoundView(code, liar.player.id, liar.sessionToken);
  assert.equal(liarView.error, undefined);
  assert.equal(liarView.round.prompt, '');
  assert.equal(liarView.round.isImposter, true);
  assert.equal(Object.hasOwn(liarView.round, 'liarCount'), false);
  const truthView = await store.getPlayerRoundView(code, truth.player.id, truth.sessionToken);
  assert.equal(truthView.round.prompt, round.commonPrompt);
  assert.equal(truthView.round.isImposter, false);
});

test('online Box on Fire keeps the first vote', async () => {
  if (process.env.NODE_ENV === 'production') return;
  const store = makeStore();
  const { code, members } = await makeBoxLobby(store, 4);
  const host = members[0];
  const started = await store.startLobby(code, host.clientId, host.sessionToken);
  assert.equal(started.error, undefined);
  host.sessionToken = started.sessionToken;
  for (let step = 0; step < 3; step += 1) {
    const advanced = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
    assert.equal(advanced.error, undefined, `advance failed: ${advanced.error}`);
    host.sessionToken = advanced.sessionToken;
  }
  const target = members[1].player.id;
  const first = await store.submitRoundVote(code, host.player.id, target, host.sessionToken);
  assert.equal(first.error, undefined);
  host.sessionToken = first.sessionToken;
  const second = await store.submitRoundVote(
    code,
    host.player.id,
    members[2].player.id,
    host.sessionToken,
  );
  assert.equal(second.error, 'vote-already-cast');
  const lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.votesByPlayerId[host.player.id], target);

  for (const member of members.slice(1)) {
    const result = await store.submitRoundVote(
      code,
      member.player.id,
      host.player.id,
      member.sessionToken,
    );
    assert.equal(result.error, undefined, `vote failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
  }
  const finished = await store.getLobby(code);
  assert.equal(finished.activeRound.phase, 'liar-reveal');
  assert.equal(typeof finished.activeRound.resolution.imposterCaught, 'boolean');
  assert.equal(Object.hasOwn(finished.activeRound, 'liarCount'), false);
  assert.ok(Array.isArray(finished.activeRound.imposterIds));
});

test('the last voter leaving still resolves Box on Fire and names the leaver', async () => {
  if (process.env.NODE_ENV === 'production') return;
  const store = makeStore();
  const { code, members } = await makeBoxLobby(store, 4);
  const host = members[0];
  const started = await store.startLobby(code, host.clientId, host.sessionToken);
  assert.equal(started.error, undefined);
  host.sessionToken = started.sessionToken;
  for (let step = 0; step < 3; step += 1) {
    const advanced = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
    assert.equal(advanced.error, undefined, `advance failed: ${advanced.error}`);
    host.sessionToken = advanced.sessionToken;
  }

  const before = await store.getLobby(code);
  const liarId = before.activeRound.imposterIds[0];
  const holdout = members.find((member) => member.player.id === liarId);
  const voters = members.filter((member) => member.player.id !== liarId);
  for (const member of voters) {
    const target = voters.find((candidate) => candidate.player.id !== member.player.id);
    const result = await store.submitRoundVote(
      code,
      member.player.id,
      target.player.id,
      member.sessionToken,
    );
    assert.equal(result.error, undefined, `vote failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
  }

  const removed = await store.removePlayer(code, holdout.player.id);
  assert.equal(removed.lobby.status, 'started');
  const lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.phase, 'liar-reveal');
  assert.equal(lobby.activeRound.resolution.imposterCaught, true);
  const departed = lobby.activeRound.departedPlayers.find((player) => player.id === liarId);
  assert.equal(departed?.name, holdout.player.name);
  const snapshot = toClientSnapshot(lobby);
  assert.equal(
    snapshot.activeRound.departedPlayers.find((player) => player.id === liarId)?.name,
    holdout.player.name,
  );
});
