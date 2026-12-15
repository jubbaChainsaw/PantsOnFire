import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from 'redis';
import { createLobbyCoordinator } from '../../server/storage/lobbyLock.js';
import { createInMemoryLobbyStore, createRedisLobbyStore, toClientSnapshot } from '../../server/storage/lobbyStore.js';
import { mountModerationRoutes } from '../../server/moderationRoutes.js';
import { createModerationStore } from '../../server/moderationStore.js';

function createFakeRedis() {
  const data = new Map();
  return {
    async get(key) {
      const row = data.get(key);
      if (!row) return null;
      if (row.expiresAt && row.expiresAt <= Date.now()) {
        data.delete(key);
        return null;
      }
      return row.value;
    },
    async set(key, value, options = {}) {
      const current = data.get(key);
      const live = current && (!current.expiresAt || current.expiresAt > Date.now());
      if (options.NX && live) return null;
      const ttl = options.PX || (options.EX ? options.EX * 1000 : 0);
      data.set(key, { value: String(value), expiresAt: ttl ? Date.now() + ttl : 0 });
      return 'OK';
    },
    async del(key) {
      return data.delete(key) ? 1 : 0;
    },
    async eval(script, { keys, arguments: args }) {
      const key = keys[0];
      const current = data.get(key)?.value || null;
      if (script.includes("redis.call('GET', KEYS[1]) == ARGV[1]")) {
        if (current === args[0]) {
          data.delete(key);
          return 1;
        }
        return 0;
      }
      const matched = current ? current.match(/"rev":(\d+)/) : null;
      const rev = matched ? matched[1] : '0';
      if (rev !== String(args[0])) return 0;
      if (script.includes('redis.call(\'DEL\'')) {
        data.delete(key);
        return 1;
      }
      const ttl = Number(args[2]) * 1000;
      data.set(key, { value: String(args[1]), expiresAt: ttl ? Date.now() + ttl : 0 });
      return 1;
    },
  };
}

async function assertConcurrentLobby(store) {
  const [first, second] = await Promise.all([
    store.createLobby({ hostName: 'Ada', hostPlayer: { name: 'Ada', clientId: 'ada' } }),
    store.createLobby({ hostName: 'Bea', hostPlayer: { name: 'Bea', clientId: 'bea' } }),
  ]);
  assert.notEqual(first.lobby.code, second.lobby.code);
  const code = first.lobby.code;
  const joined = await Promise.all([
    store.upsertPlayer(code, { name: 'Cee', clientId: 'cee' }),
    store.upsertPlayer(code, { name: 'Dee', clientId: 'dee' }),
  ]);
  assert.equal(joined.every((row) => !row.error), true);
  const lobby = await store.getLobby(code);
  assert.equal(lobby.players.length, 3);
  const removed = await store.removePlayer(code, first.player.id, {});
  assert.ok(removed.error);
  assert.equal((await store.getLobby(code)).players.length, 3);
}

test('an exhausted lobby lock reports lock-timeout and does not throw', async () => {
  const { runLocked } = createLobbyCoordinator({
    maxAttempts: 2,
    lockWaitMs: 1,
    acquireDistributed: async () => null,
  });
  let ran = false;
  const result = await runLocked('ABCDE', async () => {
    ran = true;
    return { ok: true };
  });
  assert.equal(ran, false);
  assert.equal(result.error, 'lock-timeout');
});

test('redis-shaped storage keeps concurrent creates and joins', async () => {
  const store = createRedisLobbyStore({ redis: createFakeRedis(), lobbyIdleTtlMs: 60_000 });
  await assertConcurrentLobby(store);
});

test('kick responses use the client snapshot', async () => {
  const lobbyStore = createInMemoryLobbyStore();
  const created = await lobbyStore.createLobby({
    hostName: 'Host',
    hostPlayer: { name: 'Host', clientId: 'host' },
  });
  const guest = await lobbyStore.upsertPlayer(created.lobby.code, { name: 'Guest', clientId: 'guest' });
  const handlers = [];
  const app = {
    post(_path, ...fns) { handlers.push(fns.at(-1)); },
    get() {},
    put() {},
  };
  mountModerationRoutes(app, {
    moderationStore: createModerationStore(null),
    lobbyStore,
    toClientSnapshot,
  });
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
  await handlers[1]({
    params: { code: created.lobby.code },
    body: {
      hostPlayerId: created.player.id,
      sessionToken: created.sessionToken,
      targetPlayerId: guest.player.id,
    },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.stringify(res.body).includes('playerSessions'), false);
  assert.equal(res.body.lobby.players.some((player) => player.id === guest.player.id), false);
});

test('repeating a phase request with the same id does not advance twice', async () => {
  const store = createInMemoryLobbyStore();
  const created = await store.createLobby({
    hostName: 'Host',
    hostPlayer: { name: 'Host', clientId: 'host' },
  });
  const guest = await store.upsertPlayer(created.lobby.code, { name: 'Guest', clientId: 'guest' });
  const third = await store.upsertPlayer(created.lobby.code, { name: 'Third', clientId: 'third' });
  const members = [
    { id: created.player.id, token: created.sessionToken },
    { id: guest.player.id, token: guest.sessionToken },
    { id: third.player.id, token: third.sessionToken },
  ];
  for (const member of members) {
    const ready = await store.setPlayerReady(created.lobby.code, member.id, member.token, true);
    assert.equal(ready.error, undefined);
    member.token = ready.sessionToken;
  }
  const started = await store.startLobby(created.lobby.code, 'host', members[0].token);
  assert.equal(started.error, undefined);
  const configured = await store.configureOnlineRound(created.lobby.code, 'host', started.sessionToken, {
    roundTypeId: 'prompt',
  });
  assert.equal(configured.error, undefined);
  const first = await store.advanceRoundPhase(created.lobby.code, created.player.id, configured.sessionToken, {
    expectedPhase: configured.round.phase,
    requestId: 'req-1',
  });
  assert.equal(first.error, undefined);
  const second = await store.advanceRoundPhase(created.lobby.code, created.player.id, first.sessionToken, {
    expectedPhase: configured.round.phase,
    requestId: 'req-1',
  });
  assert.equal(second.idempotent, true);
  assert.equal(second.round.phase, first.round.phase);
});

test('real Redis keeps concurrent lobby writes when REDIS_URL is set', { skip: !process.env.REDIS_URL }, async () => {
  const redis = createClient({ url: process.env.REDIS_URL });
  await redis.connect();
  const store = createRedisLobbyStore({
    redis,
    keyPrefix: `pof:test:${Date.now()}`,
    lobbyIdleTtlMs: 60_000,
  });
  try {
    await assertConcurrentLobby(store);
  } finally {
    await redis.quit();
  }
});
