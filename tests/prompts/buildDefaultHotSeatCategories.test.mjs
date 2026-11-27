import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_PROMPT_PACKS } from '../../src/data/packs/categoryPromptPacks.js';
import { buildDefaultHotSeatCategories, BULK_PROMPTS_PER_CATEGORY } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId, isValidPromptId } from '../../src/prompts/promptId.js';

test('Node can import the pack barrel once imports have .js extensions', () => {
  assert.equal(CATEGORY_PROMPT_PACKS.length, 50);
  assert.equal(CATEGORY_PROMPT_PACKS[0].id, 'sports');
});

test('the shared builder returns 50 categories with expanded prompts and adult flags', () => {
  const categories = buildDefaultHotSeatCategories();
  assert.equal(categories.length, 50);
  assert.equal(BULK_PROMPTS_PER_CATEGORY, 50);
  const sports = categories.find((category) => category.id === 'sports');
  assert.ok(sports.prompts.length >= 50);
  assert.ok(sports.prompts.some((prompt) => prompt.adultOnly === true));
  assert.ok(sports.prompts.some((prompt) => !prompt.adultOnly));
  const ids = sports.prompts.map((prompt) => makePromptId(sports.id, prompt));
  assert.ok(ids.every(isValidPromptId));
  assert.equal(new Set(ids).size, ids.length, 'stable IDs must be unique within a category');
});

test('IDs stay stable if a category array is copied and reversed', () => {
  const categories = buildDefaultHotSeatCategories();
  const sports = categories.find((category) => category.id === 'sports');
  const forward = sports.prompts.map((prompt) => makePromptId('sports', prompt));
  const reversed = [...sports.prompts].reverse().map((prompt) => makePromptId('sports', prompt));
  assert.deepEqual([...forward].sort(), [...reversed].sort());
});