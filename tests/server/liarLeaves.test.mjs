import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore } from '../../server/storage/lobbyStore.js';

const HOUR_MS = 1000 * 60 * 60;

function makeStore() {
  return createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS });
}

async function makeLobbyWithPlayers(store, playerCount) {
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
  });
  const code = created.lobby.code;
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
  ];
  for (let i = 1; i < playerCount; i += 1) {
    const joined = await store.upsertPlayer(code, {
      name: `Player ${i + 1}`,
      clientId: `client-${i + 1}`,
    });
    assert.equal(joined.error, undefined);
    members.push({
      player: joined.player,
      sessionToken: joined.sessionToken,
      clientId: `client-${i + 1}`,
    });
  }
  return { code, members };
}

async function readyAllAndStart(store, code, members) {
  for (const member of members) {
    const result = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(result.error, undefined, `ready failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
  }
  const host = members[0];
  const started = await store.startLobby(code, host.clientId, host.sessionToken);
  assert.equal(started.error, undefined, `start failed: ${started.error}`);
  host.sessionToken = started.sessionToken;
  const configured = await store.configureOnlineRound(code, host.clientId, host.sessionToken, { roundTypeId: 'prompt' });
  assert.equal(configured.error, undefined, `configure failed: ${configured.error}`);
  host.sessionToken = configured.sessionToken;
}

async function advanceToVoting(store, code, host) {
  // Hot Seat phases: host-intro, reveal, one-word, discussion, voting (advance until voting).
  for (let step = 0; step < 6; step += 1) {
    const current = await store.getLobby(code);
    if (current.activeRound.phase === 'voting') break;
    const result = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
    assert.equal(result.error, undefined, `advance failed: ${result.error}`);
    host.sessionToken = result.sessionToken;
  }
}

test('a Hot Seat liar who leaves is not auto-caught (Box on Fire handles this separately)', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 4);
  await readyAllAndStart(store, code, members);
  const host = members[0];
  await advanceToVoting(store, code, host);

  let lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.phase, 'voting');
  const liarId = lobby.activeRound.imposterIds[0];
  const liar = members.find((member) => member.player.id === liarId);
  const removed = await store.removePlayer(code, liar.player.id, {
    sessionToken: liar.sessionToken,
    actorPlayerId: liar.player.id,
  });
  assert.equal(removed.error, undefined);
  assert.equal(removed.lobby.players.length, 3);

  const remaining = members.filter((member) => member.player.id !== liarId);
  for (let index = 0; index < remaining.length; index += 1) {
    const member = remaining[index];
    const target = remaining[(index + 1) % remaining.length];
    const result = await store.submitRoundVote(
      code,
      member.player.id,
      target.player.id,
      member.sessionToken,
    );
    assert.equal(result.error, undefined, `vote failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
  }

  lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.phase, 'liar-reveal');
  assert.equal(
    lobby.activeRound.resolution.imposterCaught,
    false,
    'non-box rounds keep the existing scorer; Box on Fire voids instead',
  );
  for (const member of remaining) {
    assert.equal(
      lobby.activeRound.resolution.roundGains[member.player.id],
      0,
      'leaving does not award survival points, and votes were not for a seated liar',
    );
  }
  assert.equal(lobby.activeRound.resolution.roundGains[liarId], undefined);
});
