import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeHistoryPayload,
  createLobbyHistory,
  ingestPlayerHistory,
  restoreServerHistory,
  toPickerHistory,
} from '../../src/prompts/lobbyHistoryMerge.js';
import { pickPrompt } from '../../src/prompts/promptPicker.js';

test('empty or missing history means seen nothing', () => {
  assert.deepEqual(sanitizeHistoryPayload(null), { seenPromptIds: [], blockedPromptIds: [] });
  assert.deepEqual(sanitizeHistoryPayload({}), { seenPromptIds: [], blockedPromptIds: [] });
});

test('malformed IDs are dropped silently and lists are capped', () => {
  const sanitized = sanitizeHistoryPayload({
    seenPromptIds: ['sports:00000001', 'prompt::sports::0', 'SPORTS:00000001', 12, 'sports:00000002'],
    blockedPromptIds: ['sports:00000001', 'nope', 'sports:00000002'],
  });
  assert.deepEqual(sanitized.seenPromptIds, ['sports:00000001', 'sports:00000002']);
  assert.deepEqual(sanitized.blockedPromptIds, ['sports:00000001', 'sports:00000002']);
});

test('union treats a prompt as unseen only if nobody has seen it', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001', 'sports:00000002'],
    blockedPromptIds: ['sports:00000002'],
  });
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000003'],
    blockedPromptIds: [],
  });
  assert.deepEqual([...lobby.seen].sort(), ['sports:00000001', 'sports:00000002', 'sports:00000003']);
  assert.deepEqual(lobby.blocked, ['sports:00000002']);
});

test('the block applies if any player blocked the prompt, and fallback uses oldest-first order', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001', 'sports:00000002'],
    blockedPromptIds: ['sports:00000001', 'sports:00000002'],
  });
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000002', 'sports:00000003'],
    blockedPromptIds: ['sports:00000003', 'sports:00000002'],
  });
  assert.equal(lobby.blocked[0], 'sports:00000001');
  const pool = ['sports:00000001', 'sports:00000002', 'sports:00000003'].map((id) => ({ id }));
  const { history, currentGameIndex } = toPickerHistory(lobby);
  const picked = pickPrompt({ pool, history, currentGameIndex, rng: () => 0.99 });
  assert.equal(picked.id, 'sports:00000001');
});

test('server-written history is restored past the per-player client cap', () => {
  const lobby = createLobbyHistory();
  const ids = Array.from({ length: 6000 }, (_, index) => `sports:${index.toString(16).padStart(8, '0')}`);
  restoreServerHistory(lobby, { seenPromptIds: ids, blockedPromptIds: ids.slice(0, 10) });
  assert.equal(lobby.seen.size, 6000);
  assert.equal(lobby.blocked.length, 10);
});

test('a late joiner is merged for the next pick only', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001'],
    blockedPromptIds: [],
  });
  const firstView = toPickerHistory(lobby);
  assert.equal(firstView.history['sports:00000002'], undefined);
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000002'],
    blockedPromptIds: ['sports:00000002'],
  });
  const nextView = toPickerHistory(lobby);
  assert.ok(nextView.history['sports:00000002']);
});