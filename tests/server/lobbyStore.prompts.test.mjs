import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot } from '../../server/storage/lobbyStore.js';
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId, isValidPromptId } from '../../src/prompts/promptId.js';

const HOUR_MS = 1000 * 60 * 60;
const PROMPT_ID_PATTERN = /^[a-z0-9-]+:[0-9a-f]{8}$/;

function makeStore() {
  return createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS });
}

function poolIds(adultMode = false) {
  const ids = new Set();
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (!adultMode && prompt.adultOnly) continue;
      ids.add(makePromptId(category.id, prompt));
    }
  }
  return ids;
}

function firstSportsId() {
  const sports = buildDefaultHotSeatCategories().find((category) => category.id === 'sports');
  const first = sports.prompts.find((prompt) => !prompt.adultOnly);
  return makePromptId('sports', first);
}

function nonAdultIdsInPoolOrder() {
  const ids = [];
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (prompt.adultOnly) continue;
      ids.push(makePromptId(category.id, prompt));
    }
  }
  return ids;
}

function adultPromptIds() {
  const ids = [];
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (prompt.adultOnly) ids.push(makePromptId(category.id, prompt));
    }
  }
  return ids;
}

function historyBlockingAllExcept(remainingId) {
  const blocked = nonAdultIdsInPoolOrder().filter((id) => id !== remainingId);
  return { seenPromptIds: [...blocked], blockedPromptIds: [...blocked] };
}

async function readyAll(store, code, members) {
  for (const member of members) {
    const result = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(result.error, undefined, result.error);
    member.sessionToken = result.sessionToken;
  }
}

async function makeReadyLobby(store, { hostHistory, joinerHistory, adultMode } = {}) {
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
    settings: { adultMode: Boolean(adultMode) },
    seenPromptIds: hostHistory?.seenPromptIds,
    blockedPromptIds: hostHistory?.blockedPromptIds,
  });
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
  ];
  const joined = await store.upsertPlayer(
    created.lobby.code,
    { name: 'Player 2', clientId: 'client-2' },
    '',
    { seenPromptIds: joinerHistory?.seenPromptIds, blockedPromptIds: joinerHistory?.blockedPromptIds },
  );
  members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: 'client-2' });
  const third = await store.upsertPlayer(created.lobby.code, { name: 'Player 3', clientId: 'client-3' });
  members.push({ player: third.player, sessionToken: third.sessionToken, clientId: 'client-3' });
  await readyAll(store, created.lobby.code, members);
  const started = await store.startLobby(created.lobby.code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  members[0].sessionToken = started.sessionToken;
  const configured = await store.configureOnlineRound(created.lobby.code, members[0].clientId, members[0].sessionToken, {});
  assert.equal(configured.error, undefined, configured.error);
  members[0].sessionToken = configured.sessionToken;
  return { code: created.lobby.code, members, started: { ...started, lobby: configured.lobby } };
}

test('online rounds use stable IDs from the real pack pool, not prompt::category::index', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store);
  const round = started.lobby.activeRound;
  assert.match(round.promptKey, PROMPT_ID_PATTERN);
  assert.equal(isValidPromptId(round.promptKey), true);
  assert.ok(poolIds().has(round.promptKey), 'prompt must exist in the shared Hot Seat pool');
  assert.equal(round.roundTypeId, 'prompt');
});

test('a prompt blocked by any player is not picked while another remains', async () => {
  const blockedId = firstSportsId();
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: [blockedId], blockedPromptIds: [blockedId] },
  });
  assert.notEqual(started.lobby.activeRound.promptKey, blockedId);
});

test('empty history is accepted and malformed IDs are dropped', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: ['prompt::sports::0', 'SPORTS:ffff'], blockedPromptIds: [null] },
  });
  assert.equal(isValidPromptId(started.lobby.activeRound.promptKey), true);
});

test('late joiner history in the waiting room is merged before start', async () => {
  const blockedId = firstSportsId();
  const store = makeStore();
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
  });
  const second = await store.upsertPlayer(created.lobby.code, { name: 'Player 2', clientId: 'client-2' });
  const late = await store.upsertPlayer(
    created.lobby.code,
    { name: 'Player 3', clientId: 'client-3' },
    '',
    { seenPromptIds: [blockedId], blockedPromptIds: [blockedId] },
  );
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
    { player: second.player, sessionToken: second.sessionToken, clientId: 'client-2' },
    { player: late.player, sessionToken: late.sessionToken, clientId: 'client-3' },
  ];
  await readyAll(store, created.lobby.code, members);
  const started = await store.startLobby(created.lobby.code, 'client-host', members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  const configured = await store.configureOnlineRound(created.lobby.code, 'client-host', started.sessionToken, {});
  assert.equal(configured.error, undefined, configured.error);
  assert.notEqual(configured.lobby.activeRound.promptKey, blockedId);
});

test('adult prompts are excluded when adultMode is off', async () => {
  const adultIds = [];
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (prompt.adultOnly) adultIds.push(makePromptId(category.id, prompt));
    }
  }
  const store = makeStore();
  const { started } = await makeReadyLobby(store, { adultMode: false });
  assert.equal(adultIds.includes(started.lobby.activeRound.promptKey), false);
});

test('host history leaves one eligible non-adult id and start picks exactly that id', async () => {
  const ids = nonAdultIdsInPoolOrder();
  const onlyEligible = ids[ids.length - 1];
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: historyBlockingAllExcept(onlyEligible),
  });
  assert.equal(started.lobby.activeRound.promptKey, onlyEligible);
});

test('waiting-room joiner history leaves one eligible non-adult id and start picks exactly that id', async () => {
  const ids = nonAdultIdsInPoolOrder();
  const onlyEligible = ids[ids.length - 1];
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    joinerHistory: historyBlockingAllExcept(onlyEligible),
  });
  assert.equal(started.lobby.activeRound.promptKey, onlyEligible);
});

test('when every non-adult id is blocked, start picks the oldest blocked fallback id', async () => {
  const ids = nonAdultIdsInPoolOrder();
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: [...ids], blockedPromptIds: [...ids] },
  });
  assert.equal(adultPromptIds().includes(started.lobby.activeRound.promptKey), false);
  assert.equal(started.lobby.activeRound.promptKey, ids[0]);
});

test('public snapshots still hide liar prompts and do not include history lists', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store);
  const snapshot = toClientSnapshot(started.lobby);
  assert.equal(snapshot.activeRound.imposterPrompt, undefined);
  assert.equal(snapshot.activeRound.commonPrompt, undefined);
  assert.equal(snapshot.seenPromptIds, undefined);
  assert.ok(isValidPromptId(snapshot.activeRound.promptKey));
});

test('two clients join a lobby and receive a pack prompt rather than a legacy key', async () => {
  const store = makeStore();
  const { started, members } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: [], blockedPromptIds: [] },
    joinerHistory: { seenPromptIds: [], blockedPromptIds: [] },
  });
  const snapshot = toClientSnapshot(started.lobby);
  assert.ok(started.lobby.players.length >= 3);
  assert.match(snapshot.activeRound.promptKey, /^[a-z0-9-]+:[0-9a-f]{8}$/);
  assert.doesNotMatch(snapshot.activeRound.promptKey, /^prompt::/);
  assert.ok(poolIds().has(snapshot.activeRound.promptKey));
  const hostView = await store.getPlayerRoundView(
    started.lobby.code,
    members[0].player.id,
    members[0].sessionToken,
  );
  assert.equal(hostView.error, undefined, hostView.error);
  assert.ok(hostView.round.prompt);
  assert.equal(isValidPromptId(hostView.round.promptKey || snapshot.activeRound.promptKey), true);
});
