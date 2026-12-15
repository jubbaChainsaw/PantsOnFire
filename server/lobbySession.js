import { normalizeCode } from './normalizeCode.js';

export { normalizeCode };

/**
 * HTTP-layer session check: the caller names the player id and presents that
 * seat's current bearer token. Store mutations that look the player up from
 * the token alone stay in the lobby store.
 */
export function validateLobbyPlayerSession(lobby, playerId, sessionToken, now = Date.now()) {
  if (!lobby) return { error: 'lobby-not-found' };
  const normalizedPlayerId = String(playerId || '').trim();
  const normalizedSessionToken = String(sessionToken || '').trim();
  if (!normalizedPlayerId) return { error: 'player-id-required' };
  if (!normalizedSessionToken) return { error: 'session-token-required' };
  const player = Array.isArray(lobby.players)
    ? lobby.players.find((entry) => String(entry?.id || '') === normalizedPlayerId)
    : null;
  if (!player) return { error: 'session-player-missing' };
  const sessionEntry = lobby.playerSessions?.[normalizedPlayerId] || null;
  const currentOk = Boolean(
    sessionEntry?.token
    && sessionEntry.token === normalizedSessionToken
    && Number(sessionEntry.expiresAt) > now,
  );
  const previousOk = Boolean(
    sessionEntry?.previousToken
    && sessionEntry.previousToken === normalizedSessionToken
    && Number(sessionEntry.previousExpiresAt) > now,
  );
  if (!currentOk && !previousOk) {
    if (sessionEntry?.token === normalizedSessionToken || sessionEntry?.previousToken === normalizedSessionToken) {
      return { error: 'session-token-expired' };
    }
    return { error: 'invalid-session-token' };
  }
  return { player };
}
