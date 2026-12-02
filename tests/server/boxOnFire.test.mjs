import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeRoundTypeIds } from '../../server/storage/lobbyStore.js';

test('legacy single roundTypeId is not the online setting; roundTypeIds defaults to Hot Seat', () => {
  assert.deepEqual(sanitizeRoundTypeIds(undefined), ['prompt']);
  assert.deepEqual(sanitizeRoundTypeIds(['boxonfire']), ['boxonfire']);
});
