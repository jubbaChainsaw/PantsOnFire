import { isValidPromptId } from '../../prompts/promptId.js';

export function recordBoxHistory(historyStore, { promptKey, layerHistoryIds = [] } = {}) {
  const recorded = [];
  for (const id of [promptKey, ...(layerHistoryIds || [])]) {
    if (!isValidPromptId(id) || recorded.includes(id)) continue;
    historyStore.recordSeen(id);
    recorded.push(id);
  }
  return recorded;
}
