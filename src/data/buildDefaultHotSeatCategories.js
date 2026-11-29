import { CATEGORY_PROMPT_PACKS } from './packs/categoryPromptPacks.js';
import { buildExpandedEntityPrompts, CATEGORY_GUESSABLE_ENTITY_POOLS } from './guessableEntityPools.js';

export const BULK_PROMPTS_PER_CATEGORY = 50;

function isShortEntityPromptText(value) {
  if (typeof value !== 'string') return false;
  const normalized = value.trim();
  if (!normalized) return false;
  if (/[.!?]/.test(normalized)) return false;
  const words = normalized.split(/\s+/).filter(Boolean);
  return words.length >= 1 && words.length <= 6;
}

export function buildDefaultHotSeatCategories() {
  const categories = CATEGORY_PROMPT_PACKS.map((categoryPack) => ({
    ...categoryPack,
    prompts: (categoryPack.prompts || []).map((prompt) => ({ ...prompt })),
  }));
  for (const category of categories) {
    const hasDedicatedPool = Boolean(CATEGORY_GUESSABLE_ENTITY_POOLS[category.id]);
    const baseEntityPrompts = hasDedicatedPool
      ? (category.prompts || []).filter((prompt) => (
        !prompt?.adultOnly
        && isShortEntityPromptText(prompt?.main)
        && isShortEntityPromptText(prompt?.imposter)
      ))
      : [];
    category.prompts = [
      ...baseEntityPrompts,
      ...buildExpandedEntityPrompts(category.id, category.name, BULK_PROMPTS_PER_CATEGORY),
    ];
  }
  return categories;
}