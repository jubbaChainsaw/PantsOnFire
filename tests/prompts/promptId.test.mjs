import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePromptText,
  fnv1a32Hex,
  makePromptId,
  isValidPromptId,
  PROMPT_ID_PATTERN,
} from '../../src/prompts/promptId.js';

const basketball = { hint: 'Sports Link 1', main: 'Basketball', imposter: 'Baseball' };

test('normalizePromptText lowercases, trims, and collapses whitespace', () => {
  assert.equal(normalizePromptText('  Sports   LINK 1 '), 'sports link 1');
});

test('makePromptId is stable when the same prompt is reordered in a pool', () => {
  const idA = makePromptId('sports', basketball);
  const idB = makePromptId('sports', { ...basketball });
  assert.equal(idA, idB);
  assert.match(idA, PROMPT_ID_PATTERN);
  assert.equal(isValidPromptId(idA), true);
});

test('makePromptId changes when pack or text changes', () => {
  const base = makePromptId('sports', basketball);
  assert.notEqual(base, makePromptId('food', basketball));
  assert.notEqual(base, makePromptId('sports', { ...basketball, main: 'Tennis' }));
});

test('makePromptId is unchanged by hint capitalisation or extra spaces', () => {
  const idA = makePromptId('sports', basketball);
  const idB = makePromptId('sports', {
    hint: '  SPORTS   link 1 ',
    main: ' Basketball ',
    imposter: 'BASEBALL',
  });
  assert.equal(idA, idB);
});

test('isValidPromptId accepts only pack:hex8', () => {
  assert.equal(isValidPromptId('sports:deadbeef'), true);
  assert.equal(isValidPromptId('internet-slang:0123abcd'), true);
  assert.equal(isValidPromptId('prompt::sports::0'), false);
  assert.equal(isValidPromptId('sports:DEADBEEF'), false);
  assert.equal(isValidPromptId('Sports:deadbeef'), false);
  assert.equal(isValidPromptId(''), false);
  assert.equal(isValidPromptId(null), false);
});

test('fnv1a32Hex is deterministic and eight lowercase hex chars', () => {
  const hex = fnv1a32Hex('sports link 1\nbasketball\nbaseball');
  assert.match(hex, /^[0-9a-f]{8}$/);
  assert.equal(hex, fnv1a32Hex('sports link 1\nbasketball\nbaseball'));
});