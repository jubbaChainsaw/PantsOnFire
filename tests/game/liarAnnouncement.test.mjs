import test from 'node:test';
import assert from 'node:assert/strict';
import { liarAnnouncementNames } from '../../src/game/liarAnnouncement.js';

test('a liar who left is still named at the reveal', () => {
  const names = liarAnnouncementNames(
    [{ id: 'b', name: 'Bea' }],
    {
      imposterIds: ['a', 'b'],
      departedPlayers: [{ id: 'a', name: 'Ada' }],
    },
  );
  assert.deepEqual(names, ['Ada', 'Bea']);
});

test('a seated-only reveal does not invent a leaver', () => {
  const names = liarAnnouncementNames(
    [{ id: 'a', name: 'Ada' }],
    { imposterIds: ['a'], departedPlayers: [] },
  );
  assert.deepEqual(names, ['Ada']);
});
