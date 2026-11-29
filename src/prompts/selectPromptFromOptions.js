import { makePromptId } from './promptId.js';
import { pickPrompt } from './promptPicker.js';

export function selectPromptFromOptions(promptOptions, {
  packId,
  history,
  currentGameIndex,
  rng,
} = {}) {
  if (!Array.isArray(promptOptions) || promptOptions.length === 0) return null;
  const pool = promptOptions.map((option) => ({
    ...option,
    id: makePromptId(packId, option.prompt),
  }));
  const selected = pickPrompt({ pool, history, currentGameIndex, rng });
  if (!selected) return null;
  return { ...selected, key: selected.id };
}
