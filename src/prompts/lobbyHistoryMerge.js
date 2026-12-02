import { isValidPromptId } from './promptId.js';
import { BLOCK_GAMES } from './promptPicker.js';

export const MAX_HISTORY_IDS = 5000;

function sanitizeIdList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const value of raw) {
    if (typeof value !== 'string' || !isValidPromptId(value) || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
    if (out.length >= MAX_HISTORY_IDS) break;
  }
  return out;
}

export function sanitizeHistoryPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { seenPromptIds: [], blockedPromptIds: [] };
  }
  const seenPromptIds = sanitizeIdList(raw.seenPromptIds);
  const seenSet = new Set(seenPromptIds);
  const blockedPromptIds = sanitizeIdList(raw.blockedPromptIds);
  for (const id of blockedPromptIds) seenSet.add(id);
  return { seenPromptIds: [...seenSet], blockedPromptIds };
}

export function createLobbyHistory() {
  return { seen: new Set(), blocked: [] };
}

export function ingestPlayerHistory(lobbyHistory, rawPayload) {
  const payload = sanitizeHistoryPayload(rawPayload);
  for (const id of payload.seenPromptIds) lobbyHistory.seen.add(id);
  const present = new Set(lobbyHistory.blocked);
  for (const id of payload.blockedPromptIds) {
    if (present.has(id)) continue;
    present.add(id);
    lobbyHistory.blocked.push(id);
    lobbyHistory.seen.add(id);
  }
  return lobbyHistory;
}

export function toPickerHistory(lobbyHistory, sessionPromptIds = []) {
  const currentGameIndex = BLOCK_GAMES;
  const history = {};
  for (const id of lobbyHistory.seen) {
    history[id] = { gameIndex: 0, seenAt: 0 };
  }
  const blockedIds = [...lobbyHistory.blocked, ...sessionPromptIds];
  blockedIds.forEach((id, index) => {
    history[id] = { gameIndex: currentGameIndex, seenAt: index };
  });
  return { history, currentGameIndex };
}