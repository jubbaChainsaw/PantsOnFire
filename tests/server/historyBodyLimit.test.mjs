import test from 'node:test';
import assert from 'node:assert/strict';
import { LOBBY_JSON_LIMIT_BYTES } from '../../server/http/bodyLimit.js';
import { createPromptHistoryStore, HISTORY_LIMIT } from '../../src/prompts/promptHistoryStore.js';

test('a full Never-Repeat history fits in the lobby JSON limit', () => {
  const store = createPromptHistoryStore();
  for (let index = 0; index < HISTORY_LIMIT; index += 1) {
    store.recordSeen(`history:${index.toString(16).padStart(8, '0')}`);
  }
  const payload = {
    seenPromptIds: store.toLobbyPayload().seenPromptIds,
    blockedPromptIds: store.toLobbyPayload().blockedPromptIds,
    player: { name: 'Host', clientId: 'client-host' },
  };
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  assert.equal(payload.seenPromptIds.length, HISTORY_LIMIT);
  assert.ok(bytes < LOBBY_JSON_LIMIT_BYTES, `${bytes} should be under ${LOBBY_JSON_LIMIT_BYTES}`);
  assert.ok(bytes > 64 * 1024, 'the old 64kb limit rejected this history');
});
