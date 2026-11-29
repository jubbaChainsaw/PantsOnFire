import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPromptFromOptions } from '../../src/prompts/selectPromptFromOptions.js';
import { makePromptId } from '../../src/prompts/promptId.js';

test('selectPromptFromOptions returns null for an empty list', () => {
  assert.equal(selectPromptFromOptions([], { packId: 'sports', history: {}, currentGameIndex: 1 }), null);
});

test('selectPromptFromOptions uses a stable id and avoids a blocked prompt', () => {
  const options = [
    { key: 'prompt::sports::0', prompt: { hint: 'A', main: 'Basketball', imposter: 'Baseball' } },
    { key: 'prompt::sports::1', prompt: { hint: 'B', main: 'Tennis', imposter: 'Badminton' } },
  ];
  const blockedId = makePromptId('sports', options[0].prompt);
  const expectedId = makePromptId('sports', options[1].prompt);
  const selected = selectPromptFromOptions(options, {
    packId: 'sports',
    history: { [blockedId]: { gameIndex: 4, seenAt: 1 } },
    currentGameIndex: 5,
    rng: () => 0,
  });
  assert.equal(selected.id, expectedId);
  assert.equal(selected.key, expectedId);
  assert.equal(selected.prompt.main, 'Tennis');
});
