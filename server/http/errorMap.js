/**
 * One status map for lobby store errors. Unmapped codes default to 400 so a
 * handler cannot fall through to HTTP 200 with `lobby: null`.
 */

export const ERROR_STATUS = {
  'not-found': 404,
  'lobby-not-found': 404,
  'round-not-found': 404,
  'already-started': 409,
  'lobby-already-started': 409,
  'lobby-ended': 409,
  'client-id-in-use': 409,
  'lobby-full': 409,
  'lobby-not-started': 409,
  'not-enough-players': 409,
  'not-enough-ready-players': 409,
  'host-not-ready': 409,
  'round-already-configured': 409,
  'round-not-finished': 409,
  'not-two-truths-round': 409,
  'twotruths-input-not-active': 409,
  'twotruths-voting-not-active': 409,
  'twotruths-submissions-incomplete': 409,
  'not-your-turn': 409,
  'one-word-not-active': 409,
  'invalid-one-word-action': 409,
  'voting-not-active': 409,
  'vote-target-invalid': 409,
  'phase-advance-not-allowed': 409,
  'voting-incomplete': 409,
  'invalid-round-phase': 409,
  'lock-timeout': 503,
  'round-generation-failed': 500,
  'session-token-required': 400,
  'player-id-required': 400,
  'host-session-token-required': 400,
  'vote-target-required': 400,
  'twotruths-invalid-items': 400,
  'twotruths-invalid-lie-index': 400,
  'invalid-session-token': 401,
  'session-token-expired': 401,
  'token-rotation-required': 401,
  'host-only': 403,
  'session-player-missing': 410,
  'round-player-missing': 410,
  'lobby-session-expired': 410,
};

const PUBLIC_CODE = {
  'not-found': 'lobby-not-found',
  'already-started': 'lobby-already-started',
  'lock-timeout': 'lobby-busy',
  'vote-target-invalid': 'invalid-vote-target',
  'voting-not-active': 'round-phase-not-voting',
  'phase-advance-not-allowed': 'round-phase-not-advanceable',
  'voting-incomplete': 'round-phase-not-advanceable',
  'invalid-round-phase': 'round-phase-not-advanceable',
};

const PHASE_ERRORS = new Set([
  'voting-not-active',
  'phase-advance-not-allowed',
  'voting-incomplete',
  'invalid-round-phase',
]);

/**
 * @returns {boolean} true when a response was sent
 */
export function sendStoreError(res, result, {
  includeEndedLobby = true,
  toClientSnapshot = (lobby) => lobby,
  minPlayers = 3,
} = {}) {
  if (!result?.error) return false;
  const code = String(result.error);
  const status = ERROR_STATUS[code] ?? 400;
  const body = { error: PUBLIC_CODE[code] || code };
  if (code === 'lobby-full') {
    body.maxPlayers = Number(result.maxPlayers || 0);
  }
  if (code === 'not-enough-players' || code === 'not-enough-ready-players') {
    body.minPlayers = Number(result.minPlayers || minPlayers);
  }
  if (code === 'not-enough-ready-players') {
    body.readyCount = Number(result.readyCount || 0);
  }
  if (code === 'lobby-ended' && includeEndedLobby && typeof toClientSnapshot === 'function') {
    body.lobby = toClientSnapshot(result.lobby || null);
  }
  if (PHASE_ERRORS.has(code)) {
    body.phase = result.phase || null;
  }
  res.status(status).json(body);
  return true;
}
