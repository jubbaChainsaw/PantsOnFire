const MAX_MESSAGES_PER_LOBBY = 40;
const CHAT_TTL_MS = 2 * 60 * 60 * 1000;

/** @type {Map<string, Array<Record<string, unknown>>>} */
const messagesByLobbyCode = new Map();
/** @type {Map<string, number>} */
const touchedAtByLobbyCode = new Map();

function touchLobby(code) {
  touchedAtByLobbyCode.set(code, Date.now());
}

export function sweepExpiredLobbyChat(now = Date.now()) {
  for (const [code, touchedAt] of touchedAtByLobbyCode.entries()) {
    if (now - touchedAt < CHAT_TTL_MS) continue;
    messagesByLobbyCode.delete(code);
    touchedAtByLobbyCode.delete(code);
  }
}

export function appendLobbyChatMessage(code, message) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized || !message) return;
  sweepExpiredLobbyChat();
  const list = messagesByLobbyCode.get(normalized) || [];
  list.push(message);
  while (list.length > MAX_MESSAGES_PER_LOBBY) list.shift();
  messagesByLobbyCode.set(normalized, list);
  touchLobby(normalized);
}

export function recentLobbyChatMessages(code, limit = MAX_MESSAGES_PER_LOBBY) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return [];
  sweepExpiredLobbyChat();
  const touchedAt = touchedAtByLobbyCode.get(normalized) || 0;
  if (touchedAt && Date.now() - touchedAt > CHAT_TTL_MS) {
    clearLobbyChatContext(normalized);
    return [];
  }
  const list = messagesByLobbyCode.get(normalized) || [];
  return list.slice(-Math.max(1, Math.min(limit, MAX_MESSAGES_PER_LOBBY)));
}

export function clearLobbyChatContext(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return;
  messagesByLobbyCode.delete(normalized);
  touchedAtByLobbyCode.delete(normalized);
}
