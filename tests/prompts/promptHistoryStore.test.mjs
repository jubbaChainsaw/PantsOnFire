import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_LIMIT, HISTORY_STORAGE_KEY, createPromptHistoryStore } from '../../src/prompts/promptHistoryStore.js';

function memoryStorage(initial = null) {
  const data = new Map();
  if (initial !== null) data.set(HISTORY_STORAGE_KEY, initial);
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

test('beginGame increments the game index and does not clear history', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  store.beginGame();
  store.recordSeen('sports:00000001');
  store.beginGame();
  assert.equal(store.getCurrentGameIndex(), 2);
  assert.equal(store.getHistoryMap()['sports:00000001'].gameIndex, 1);
});

test('recordSeen ignores invalid IDs', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  store.beginGame();
  store.recordSeen('prompt::sports::0');
  store.recordSeen('');
  store.recordSeen('sports:00000001');
  assert.deepEqual(Object.keys(store.getHistoryMap()), ['sports:00000001']);
});

test('corrupt or old-format storage resets to empty and warns', () => {
  const warnings = [];
  const storeA = createPromptHistoryStore({
    storage: memoryStorage('{not json'),
    warn: (message) => warnings.push(message),
  });
  assert.equal(storeA.getCurrentGameIndex(), 0);
  assert.deepEqual(storeA.getHistoryMap(), {});
  assert.ok(warnings.length >= 1);

  const storeB = createPromptHistoryStore({
    storage: memoryStorage(JSON.stringify({ version: 0, entries: { 'sports:00000001': { gameIndex: 1 } } })),
    warn: (message) => warnings.push(message),
  });
  assert.deepEqual(storeB.getHistoryMap(), {});
});

test('history cap evicts the oldest entries first', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 0 });
  store.beginGame();
  for (let i = 0; i < HISTORY_LIMIT + 25; i += 1) {
    const hex = i.toString(16).padStart(8, '0');
    store.recordSeen(`sports:${hex}`, { now: i + 1 });
  }
  const map = store.getHistoryMap();
  assert.equal(Object.keys(map).length, HISTORY_LIMIT);
  assert.equal(map['sports:00000000'], undefined);
  assert.ok(map['sports:00000019']);
});

test('noteOnlineGame increments once for the same started revision', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  assert.equal(store.noteOnlineGame('rev-a'), true);
  assert.equal(store.noteOnlineGame('rev-a'), false);
  assert.equal(store.getCurrentGameIndex(), 1);
  assert.equal(store.noteOnlineGame('rev-b'), true);
  assert.equal(store.getCurrentGameIndex(), 2);
});

test('a new store does not increment a started revision already saved', () => {
  const storage = memoryStorage();
  const first = createPromptHistoryStore({ storage, now: () => 1000 });
  first.noteOnlineGame('rev-b');
  assert.equal(first.getCurrentGameIndex(), 1);
  const second = createPromptHistoryStore({ storage, now: () => 1000 });
  assert.equal(second.noteOnlineGame('rev-b'), false);
  assert.equal(second.getCurrentGameIndex(), 1);
});

test('beginGame still increments and does not erase the remembered online revision', () => {
  const storage = memoryStorage();
  const store = createPromptHistoryStore({ storage, now: () => 1000 });
  assert.equal(store.noteOnlineGame('rev-a'), true);
  assert.equal(store.beginGame(), 2);
  const reloaded = createPromptHistoryStore({ storage, now: () => 1000 });
  assert.equal(reloaded.getCurrentGameIndex(), 2);
  assert.equal(reloaded.noteOnlineGame('rev-a'), false);
  assert.equal(reloaded.getCurrentGameIndex(), 2);
});

test('noteOnlineGame ignores empty and non-string revisions', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  assert.equal(store.noteOnlineGame(''), false);
  assert.equal(store.noteOnlineGame(null), false);
  assert.equal(store.noteOnlineGame(undefined), false);
  assert.equal(store.noteOnlineGame(12), false);
  assert.equal(store.getCurrentGameIndex(), 0);
  assert.equal(store.noteOnlineGame('rev-a'), true);
  assert.equal(store.getCurrentGameIndex(), 1);
});

test('toLobbyPayload lists seen IDs and oldest-first blocked IDs', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 0 });
  store.beginGame();
  store.recordSeen('sports:00000001', { now: 10 });
  store.beginGame();
  store.recordSeen('sports:00000002', { now: 20 });
  const payload = store.toLobbyPayload();
  assert.deepEqual(new Set(payload.seenPromptIds), new Set(['sports:00000001', 'sports:00000002']));
  assert.deepEqual(payload.blockedPromptIds, ['sports:00000001', 'sports:00000002']);
});