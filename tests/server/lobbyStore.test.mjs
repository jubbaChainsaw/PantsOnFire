import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot } from '../../server/storage/lobbyStore.js';

const HOUR_MS = 1000 * 60 * 60;

function makeStore(overrides = {}) {
  return createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS, ...overrides });
}

async function makeLobbyWithPlayers(store, playerCount = 3) {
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
  return started;
}

/** Match production flow: after startLobby the active round is lobby-pending until host configures mode. */
async function configurePromptHotSeatRound(store, code, members) {
  const host = members[0];
  const configured = await store.configureOnlineRound(code, host.clientId, host.sessionToken, {
    roundTypeId: 'prompt',
  });
  assert.equal(configured.error, undefined, `configureOnlineRound failed: ${configured.error}`);
  host.sessionToken = configured.sessionToken;
}

test('createLobby issues server-generated code and strong session token', async () => {
  const store = makeStore();
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
  });
  assert.match(created.lobby.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(created.player.isHost, true);
  assert.ok(created.sessionToken.length >= 24, 'session token should be long');
  assert.match(created.sessionToken, /^sess-/);
});

test('join cannot self-assign host status or a starting score', async () => {
  const store = makeStore();
  const { code } = await makeLobbyWithPlayers(store, 1);
  const joined = await store.upsertPlayer(code, {
    name: 'Sneaky',
    clientId: 'client-sneaky',
    isHost: true,
    score: 999,
  });
  assert.equal(joined.error, undefined);
  assert.equal(joined.player.isHost, false);
  assert.equal(joined.player.score, 0);
});

test('join cannot reclaim another player seat without their session token', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const victim = members[1];
  const hijack = await store.upsertPlayer(code, {
    name: 'Hijacker',
    clientId: victim.clientId,
  });
  assert.equal(hijack.error, 'client-id-in-use');
  const lobby = await store.getLobby(code);
  const seat = lobby.players.find((p) => p.clientId === victim.clientId);
  assert.equal(seat.name, victim.player.name, 'victim seat must be untouched');
});

test('join cannot reclaim the host seat by sending the host clientId', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const host = members[0];
  const hijack = await store.upsertPlayer(code, {
    name: 'Fake Host',
    clientId: host.clientId,
    isHost: true,
  });
  assert.equal(hijack.error, 'client-id-in-use');
});

test('join with a valid session token reclaims the seat and rotates the token', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const member = members[1];
  const reclaimed = await store.upsertPlayer(
    code,
    { name: 'New Name', clientId: member.clientId },
    member.sessionToken
  );
  assert.equal(reclaimed.error, undefined);
  assert.equal(reclaimed.player.id, member.player.id, 'seat identity preserved');
  assert.equal(reclaimed.player.name, 'New Name');
  assert.notEqual(reclaimed.sessionToken, member.sessionToken, 'token must rotate');
});

test('join with a colliding player id gets a fresh server id', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const victim = members[1];
  const joined = await store.upsertPlayer(code, {
    id: victim.player.id,
    name: 'Collider',
    clientId: 'client-collider',
  });
  assert.equal(joined.error, undefined);
  assert.notEqual(joined.player.id, victim.player.id);
  const lobby = await store.getLobby(code);
  assert.equal(lobby.players.length, 4, 'victim must not be displaced');
});

test('lobby enforces max players', async () => {
  const store = makeStore();
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
    maxPlayers: 3,
  });
  const code = created.lobby.code;
  await store.upsertPlayer(code, { name: 'P2', clientId: 'c2' });
  await store.upsertPlayer(code, { name: 'P3', clientId: 'c3' });
  const overflow = await store.upsertPlayer(code, { name: 'P4', clientId: 'c4' });
  assert.equal(overflow.error, 'lobby-full');
});

test('start requires the host session token and generates a round with one liar', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  for (const member of members) {
    const result = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    member.sessionToken = result.sessionToken;
  }
  const badStart = await store.startLobby(code, 'client-host', 'sess-bogus');
  assert.equal(badStart.error, 'token-rotation-required');

  const started = await store.startLobby(code, 'client-host', members[0].sessionToken);
  assert.equal(started.error, undefined);
  members[0].sessionToken = started.sessionToken;
  await configurePromptHotSeatRound(store, code, members);
  const lobby = await store.getLobby(code);
  assert.equal(lobby.status, 'started');
  const round = lobby.activeRound;
  assert.ok(round, 'round must exist');
  assert.equal(round.imposterIds.length, 1);
  const liarId = round.imposterIds[0];
  for (const player of lobby.players) {
    const expected = player.id === liarId ? round.imposterPrompt : round.commonPrompt;
    assert.equal(round.promptsByPlayerId[player.id], expected);
  }
});

test('public snapshots never leak liar identity or prompts before reveal', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  await configurePromptHotSeatRound(store, code, members);
  const lobby = await store.getLobby(code);
  const snapshot = toClientSnapshot(lobby);
  const publicRound = snapshot.activeRound;
  assert.ok(publicRound, 'round should be present in snapshot');
  assert.equal(publicRound.imposterIds, undefined, 'liar ids must be hidden');
  assert.equal(publicRound.imposterPrompt, undefined, 'imposter prompt must be hidden');
  assert.equal(publicRound.commonPrompt, undefined, 'common prompt must be hidden');
  assert.equal(publicRound.promptsByPlayerId, undefined);
  assert.equal(publicRound.mediaByPlayerId, undefined);
  assert.equal(publicRound.votesByPlayerId, undefined);
});

test('private round view requires the matching session token', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  await configurePromptHotSeatRound(store, code, members);
  const member = members[1];
  const other = members[2];

  const missing = await store.getPlayerRoundView(code, member.player.id, '');
  assert.equal(missing.error, 'session-token-required');

  const crossed = await store.getPlayerRoundView(code, member.player.id, other.sessionToken);
  assert.equal(crossed.error, 'invalid-session-token');

  const view = await store.getPlayerRoundView(code, member.player.id, member.sessionToken);
  assert.equal(view.error, undefined);
  assert.ok(view.round.prompt, 'player should receive a prompt');
  const lobby = await store.getLobby(code);
  const isLiar = lobby.activeRound.imposterIds.includes(member.player.id);
  assert.equal(view.round.isImposter, isLiar);
});

test('advanceRoundPhase is host-only after the lobby has started', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  await configurePromptHotSeatRound(store, code, members);
  const host = members[0];
  const guest = members[1];

  const denied = await store.advanceRoundPhase(
    code,
    guest.player.id,
    guest.sessionToken,
  );
  assert.equal(denied.error, 'host-only');

  const allowed = await store.advanceRoundPhase(
    code,
    host.player.id,
    host.sessionToken,
  );
  assert.equal(allowed.error, undefined);
  assert.equal(allowed.round?.phase, 'reveal');
  host.sessionToken = allowed.sessionToken;
});

test('voting flow: validation, server scoring, and reveal-phase disclosure', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  await configurePromptHotSeatRound(store, code, members);

  const advance = async (member) => {
    const result = await store.advanceRoundPhase(code, member.player.id, member.sessionToken);
    assert.equal(result.error, undefined, `advance failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
    return result;
  };

  const early = await store.submitRoundVote(
    code,
    members[0].player.id,
    members[1].player.id,
    members[0].sessionToken
  );
  assert.equal(early.error, 'voting-not-active');

  await advance(members[0]); // host-intro -> reveal
  await advance(members[0]); // reveal -> one-word
  await advance(members[0]); // one-word -> discussion
  await advance(members[0]); // discussion -> voting

  const selfVote = await store.submitRoundVote(
    code,
    members[0].player.id,
    members[0].player.id,
    members[0].sessionToken
  );
  assert.equal(selfVote.error, 'vote-target-invalid');

  const ghostVote = await store.submitRoundVote(
    code,
    members[0].player.id,
    'opl-not-a-member',
    members[0].sessionToken
  );
  assert.equal(ghostVote.error, 'vote-target-invalid');

  let lobby = await store.getLobby(code);
  const liarId = lobby.activeRound.imposterIds[0];
  const liar = members.find((m) => m.player.id === liarId);
  const innocents = members.filter((m) => m.player.id !== liarId);

  // Everyone votes for the liar; the liar votes for an innocent.
  for (const member of innocents) {
    const result = await store.submitRoundVote(code, member.player.id, liarId, member.sessionToken);
    assert.equal(result.error, undefined, `vote failed: ${result.error}`);
    member.sessionToken = result.sessionToken;
  }
  const liarResult = await store.submitRoundVote(
    code,
    liar.player.id,
    innocents[0].player.id,
    liar.sessionToken
  );
  assert.equal(liarResult.error, undefined);
  liar.sessionToken = liarResult.sessionToken;
  assert.equal(liarResult.votingComplete, true);

  lobby = await store.getLobby(code);
  const round = lobby.activeRound;
  assert.equal(round.phase, 'liar-reveal');
  assert.equal(round.resolution.imposterCaught, true);
  for (const member of innocents) {
    assert.equal(round.resolution.roundGains[member.player.id], 1, 'correct vote earns 1');
  }
  assert.equal(round.resolution.roundGains[liarId], 0, 'caught liar earns nothing');

  // At reveal the public round may (and must) disclose the liar.
  const snapshot = toClientSnapshot(lobby);
  assert.deepEqual(snapshot.activeRound.imposterIds, [liarId]);
});

test('online Two Truths: configure, submit, vote matrix, host reveal advance', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  const host = members[0];

  const configured = await store.configureOnlineRound(code, host.clientId, host.sessionToken, {
    roundTypeId: 'twotruths',
    categoryId: 'sports',
  });
  assert.equal(configured.error, undefined);
  host.sessionToken = configured.sessionToken;
  let lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.roundTypeId, 'twotruths');
  assert.equal(lobby.activeRound.phase, 'host-intro');

  const snap0 = toClientSnapshot(lobby);
  assert.equal(snap0.activeRound.twoTruthsData?.submissionsByPlayerId, undefined);

  let advance = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
  assert.equal(advance.error, undefined);
  assert.equal(advance.round?.phase, 'twotruths-input');
  host.sessionToken = advance.sessionToken;

  const mkSub = (label) => ({
    items: [`${label}a`, `${label}b`, `${label}c`],
    lieIndex: 1,
    burnedOut: false,
    timedOut: false,
  });

  for (const member of members) {
    const sub = await store.submitTwoTruthsSubmission(
      code,
      member.player.id,
      member.sessionToken,
      mkSub(member.player.name),
    );
    assert.equal(sub.error, undefined, `submit ${member.player.name}`);
    member.sessionToken = sub.sessionToken;
  }
  lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.phase, 'twotruths-voting');
  const pub = toClientSnapshot(lobby);
  assert.ok(pub.activeRound.twoTruthsData?.presentationsByPlayerId);
  assert.equal(pub.activeRound.twoTruthsData?.submissionsByPlayerId, undefined);

  for (const voter of members) {
    for (const author of members) {
      if (author.player.id === voter.player.id) continue;
      const deck = lobby.activeRound.twoTruthsData.presentationsByPlayerId[author.player.id];
      const wrong = deck.items.findIndex((_, i) => i !== deck.lieIndex);
      const v = await store.submitTwoTruthsAuthorVote(
        code,
        voter.player.id,
        voter.sessionToken,
        author.player.id,
        wrong,
      );
      assert.equal(v.error, undefined, `vote ${voter.player.id} on ${author.player.id}`);
      voter.sessionToken = v.sessionToken;
    }
  }
  lobby = await store.getLobby(code);
  assert.equal(lobby.activeRound.phase, 'twotruths-reveal');
  assert.ok(lobby.activeRound.resolution);
  const resolution = lobby.activeRound.resolution;
  for (const voter of members) {
    assert.equal(
      resolution.roundBreakdown[voter.player.id].voteHit,
      0,
      'all-wrong ballots record no vote hits',
    );
    assert.equal(
      resolution.roundGains[voter.player.id],
      2,
      'each author earns +1 per fooled voter (2 peers)',
    );
  }
  for (const author of members) {
    assert.equal(
      resolution.roundBreakdown[author.player.id].fooledCount,
      2,
      'each author fools the two other voters',
    );
  }

  const joiner = members[1];
  const deniedAdvance = await store.advanceRoundPhase(
    code,
    joiner.player.id,
    joiner.sessionToken,
  );
  assert.equal(deniedAdvance.error, 'host-only');

  advance = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
  assert.equal(advance.error, undefined);
  assert.equal(advance.round?.phase, 'results');
});

test('online Two Truths: spotting lies awards voters authoritative voteHit gains', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  await readyAllAndStart(store, code, members);
  const host = members[0];

  let configured = await store.configureOnlineRound(code, host.clientId, host.sessionToken, {
    roundTypeId: 'twotruths',
    categoryId: 'sports',
  });
  host.sessionToken = configured.sessionToken;
  let advance = await store.advanceRoundPhase(code, host.player.id, host.sessionToken);
  host.sessionToken = advance.sessionToken;

  const mkSub = (label) => ({
    items: [`${label}a`, `${label}b`, `${label}c`],
    lieIndex: 1,
    burnedOut: false,
    timedOut: false,
  });
  for (const member of members) {
    const sub = await store.submitTwoTruthsSubmission(
      code,
      member.player.id,
      member.sessionToken,
      mkSub(member.player.name),
    );
    member.sessionToken = sub.sessionToken;
  }
  let lobby = await store.getLobby(code);
  for (const voter of members) {
    for (const author of members) {
      if (author.player.id === voter.player.id) continue;
      const deck = lobby.activeRound.twoTruthsData.presentationsByPlayerId[author.player.id];
      const v = await store.submitTwoTruthsAuthorVote(
        code,
        voter.player.id,
        voter.sessionToken,
        author.player.id,
        deck.lieIndex,
      );
      assert.equal(v.error, undefined);
      voter.sessionToken = v.sessionToken;
    }
  }
  lobby = await store.getLobby(code);
  const resolution = lobby.activeRound.resolution;
  for (const voter of members) {
    assert.equal(resolution.roundGains[voter.player.id], 2, '+1 per other author spotted');
    assert.equal(resolution.roundBreakdown[voter.player.id].voteHit, 2);
  }
  for (const author of members) {
    assert.equal(resolution.roundBreakdown[author.player.id].fooledCount, 0);
  }
});

test('resume rotates the session token and invalidates the old one', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const member = members[1];
  const resumed = await store.resumePlayer(code, member.sessionToken, member.clientId);
  assert.equal(resumed.error, undefined);
  assert.notEqual(resumed.sessionToken, member.sessionToken);
  const replay = await store.resumePlayer(code, member.sessionToken, member.clientId);
  assert.equal(replay.error, undefined);
  assert.equal(replay.sessionToken, resumed.sessionToken);
  const lobby = await store.getLobby(code);
  lobby.playerSessions[member.player.id].previousExpiresAt = Date.now() - 1000;
  await store.saveLobby(lobby);
  const expiredReplay = await store.resumePlayer(code, member.sessionToken, member.clientId);
  assert.equal(expiredReplay.error, 'invalid-session-token');
});

test('expired session tokens are rejected', async () => {
  const store = makeStore({ sessionTokenTtlMs: -1 });
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
  });
  const resumed = await store.resumePlayer(created.lobby.code, created.sessionToken, 'client-host');
  assert.equal(resumed.error, 'lobby-session-expired');
});

test('completeHostedOnlineGame requires linked host auth and a finished match', async () => {
  const store = makeStore();
  const { code, members } = await makeLobbyWithPlayers(store, 3);
  const host = members[0];
  await readyAllAndStart(store, code, members);
  await configurePromptHotSeatRound(store, code, members);

  const missingAuth = await store.completeHostedOnlineGame(
    code,
    host.player.id,
    host.sessionToken,
  );
  assert.equal(missingAuth.error, 'host-not-linked');

  const created = await store.createLobby({
    hostName: 'Auth Host',
    hostPlayer: { name: 'Auth Host', clientId: 'client-auth-host' },
    hostAuthUserId: 'auth-user-99',
    settings: { themeName: 'Pirates', winCondition: 'points', pointsToWin: 5 },
  });
  const authCode = created.lobby.code;
  const authHost = {
    player: created.player,
    sessionToken: created.sessionToken,
    clientId: 'client-auth-host',
  };
  for (let i = 1; i < 3; i += 1) {
    const joined = await store.upsertPlayer(authCode, {
      name: `Guest ${i}`,
      clientId: `client-guest-${i}`,
    });
    assert.equal(joined.error, undefined);
    const guestReady = await store.setPlayerReady(
      authCode,
      joined.player.id,
      joined.sessionToken,
      true,
    );
    assert.equal(guestReady.error, undefined);
  }
  const hostReady = await store.setPlayerReady(
    authCode,
    authHost.player.id,
    authHost.sessionToken,
    true,
  );
  assert.equal(hostReady.error, undefined);
  authHost.sessionToken = hostReady.sessionToken;
  const started = await store.startLobby(
    authCode,
    authHost.clientId,
    authHost.sessionToken,
  );
  assert.equal(started.error, undefined);
  authHost.sessionToken = started.sessionToken;

  const configured = await store.configureOnlineRound(
    authCode,
    authHost.clientId,
    authHost.sessionToken,
    { roundTypeId: 'prompt' },
  );
  assert.equal(configured.error, undefined);
  authHost.sessionToken = configured.sessionToken;

  const notDone = await store.completeHostedOnlineGame(
    authCode,
    authHost.player.id,
    authHost.sessionToken,
  );
  assert.equal(notDone.error, 'game-not-complete');

  const lobby = await store.getLobby(authCode);
  lobby.players = lobby.players.map((player, index) => ({
    ...player,
    score: index === 0 ? 5 : 0,
  }));
  await store.saveLobby(lobby);
  const complete = await store.completeHostedOnlineGame(
    authCode,
    authHost.player.id,
    authHost.sessionToken,
  );
  assert.equal(complete.error, undefined);
  assert.equal(complete.hostAuthUserId, 'auth-user-99');
  assert.equal(complete.themeName, 'Pirates');
  assert.equal(complete.alreadyRecorded, false);

  const again = await store.completeHostedOnlineGame(
    authCode,
    authHost.player.id,
    authHost.sessionToken,
  );
  assert.equal(again.error, undefined);
  assert.equal(again.alreadyRecorded, true);
});
