import { io } from 'socket.io-client';
import { getLobbyApiBase, getLobbyServerOrigin } from '../lib/lobbyApiEnv.js';
import { getNativeHostingHeaders } from '../lib/nativeHostingCredentials.js';

/** Resolve per call: module load can run before `window` exists; preview needs same-origin `/api` + Vite proxy. */
function lobbyApiBase() {
  return getLobbyApiBase();
}

function lobbyServerOrigin() {
  return getLobbyServerOrigin();
}

function randomId(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeCode(lobbyCode) {
  return String(lobbyCode || '').trim().toUpperCase();
}

async function requestJson(path, { method = 'GET', body, accessToken = '' } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...getNativeHostingHeaders(),
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const response = await fetch(`${lobbyApiBase()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const code = payload?.error || 'request-failed';
    const error = new Error(code);
    error.code = code;
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

export function createOnlinePlayer({ name, clientId, isHost = false }) {
  return {
    id: randomId('opl'),
    name: String(name || '').trim() || 'Player',
    clientId: String(clientId || ''),
    isHost: Boolean(isHost),
    joinedAt: nowIso(),
    color: '',
    personaId: '',
    personaBio: '',
    personaImageSrc: '',
  };
}

export async function createLobbyOnServer({
  hostName,
  hostPlayer,
  maxPlayers,
  settings,
  accessToken = '',
  seenPromptIds = [],
  blockedPromptIds = [],
} = {}) {
  const payload = await requestJson('/lobbies', {
    method: 'POST',
    body: { hostName, hostPlayer, maxPlayers, settings, seenPromptIds, blockedPromptIds },
    accessToken,
  });
  return {
    lobby: payload?.lobby || null,
    player: payload?.player || null,
    sessionToken: payload?.sessionToken || '',
  };
}

export async function readLobbySnapshot(lobbyCode) {
  const normalizedCode = normalizeCode(lobbyCode);
  if (!normalizedCode) return null;
  try {
    const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}`);
    return payload?.lobby || null;
  } catch (error) {
    if (error?.status === 404 || error?.code === 'lobby-not-found') return null;
    throw error;
  }
}

export async function joinLobbyOnServer(lobbyCode, player, {
  sessionToken = '',
  seenPromptIds = [],
  blockedPromptIds = [],
} = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/join`, {
    method: 'POST',
    body: {
      player,
      sessionToken: String(sessionToken || ''),
      seenPromptIds,
      blockedPromptIds,
    },
  });
  return {
    lobby: payload?.lobby || null,
    player: payload?.player || null,
    sessionToken: payload?.sessionToken || '',
  };
}

export async function leaveLobbyOnServer(lobbyCode, { role, playerId, sessionToken } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/leave`, {
    method: 'POST',
    body: {
      role,
      playerId,
      sessionToken: String(sessionToken || ''),
    },
  });
  return payload?.lobby || null;
}

export async function resumeLobbySessionOnServer(lobbyCode, { playerId, sessionToken, clientId } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/resume`, {
    method: 'POST',
    body: { playerId, sessionToken, clientId },
  });
  return {
    lobby: payload?.lobby || null,
    player: payload?.player || null,
    sessionToken: payload?.sessionToken || '',
    role: payload?.role || null,
  };
}

export async function startLobbyOnServer(lobbyCode, { hostClientId, sessionToken } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/start`, {
    method: 'POST',
    body: { hostClientId, sessionToken },
  });
  return {
    lobby: payload?.lobby || null,
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function configureRoundOnServer(
  lobbyCode,
  { hostClientId, sessionToken, roundTypeId, categoryId = '', promptKey = '' } = {},
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/round/configure`, {
    method: 'POST',
    body: {
      hostClientId,
      sessionToken,
      roundTypeId: String(roundTypeId || '').trim(),
      categoryId: String(categoryId || '').trim(),
      promptKey: String(promptKey || '').trim(),
    },
  });
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function setLobbyReadyOnServer(lobbyCode, { playerId, sessionToken, ready } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/ready`, {
    method: 'POST',
    body: { playerId, sessionToken, ready: Boolean(ready) },
  });
  return {
    lobby: payload?.lobby || null,
    playerId: payload?.playerId || '',
    isReady: Boolean(payload?.playerReadyState),
    rotatedSessionToken: payload?.rotatedSessionToken || '',
    readyCount: Number(payload?.readyCount || 0),
    totalCount: Number(payload?.totalCount || 0),
  };
}

export async function readCurrentRoundOnServer(lobbyCode) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/round`);
  return {
    round: payload?.round || null,
    activeRoundRevision: payload?.activeRoundRevision || null,
  };
}

export async function readPrivateRoundOnServer(lobbyCode, { playerId, sessionToken } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(
    `/lobbies/${encodeURIComponent(normalizedCode)}/round/private`,
    {
      method: 'POST',
      body: {
        playerId: String(playerId || ''),
        sessionToken: String(sessionToken || ''),
      },
    },
  );
  return {
    round: payload?.round || null,
  };
}

export async function createNextRoundOnServer(lobbyCode, { hostClientId, sessionToken } = {}) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/rounds/next`, {
    method: 'POST',
    body: { hostClientId, sessionToken },
  });
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function advanceRoundPhaseOnServer(
  lobbyCode,
  { playerId, sessionToken, expectedPhase = '', requestId = '' } = {},
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/round/phase/advance`, {
    method: 'POST',
    body: {
      playerId,
      sessionToken,
      expectedPhase: String(expectedPhase || ''),
      requestId: String(requestId || ''),
    },
  });
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    phase: payload?.phase || '',
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function submitOneWordTurnOnServer(
  lobbyCode,
  { playerId, sessionToken, action, word } = {},
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/round/one-word`, {
    method: 'POST',
    body: { playerId, sessionToken, action, word },
  });
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    phase: payload?.phase || '',
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function submitRoundVotesOnServer(
  lobbyCode,
  { playerId, sessionToken, votesByPlayerId, closeVoting = false } = {}
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const normalizedVotes = votesByPlayerId && typeof votesByPlayerId === 'object'
    ? votesByPlayerId
    : {};
  const targetId = String(normalizedVotes[playerId] || '').trim();
  const payload = await requestJson(`/lobbies/${encodeURIComponent(normalizedCode)}/round/votes`, {
    method: 'POST',
    body: {
      playerId,
      targetId,
      sessionToken,
      closeVoting: Boolean(closeVoting),
    },
  });
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    phase: payload?.phase || '',
    rotatedSessionToken: payload?.rotatedSessionToken || '',
    votingComplete: Boolean(payload?.votingComplete),
    results: payload?.results || null,
  };
}

export async function submitTwoTruthsSubmissionOnServer(
  lobbyCode,
  { playerId, sessionToken, submission } = {},
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(
    `/lobbies/${encodeURIComponent(normalizedCode)}/round/two-truths/submit`,
    {
      method: 'POST',
      body: { playerId, sessionToken, submission: submission || {} },
    },
  );
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export async function submitTwoTruthsAuthorVoteOnServer(
  lobbyCode,
  { playerId, sessionToken, authorId, lieIndex } = {},
) {
  const normalizedCode = normalizeCode(lobbyCode);
  const payload = await requestJson(
    `/lobbies/${encodeURIComponent(normalizedCode)}/round/two-truths/vote`,
    {
      method: 'POST',
      body: { playerId, sessionToken, authorId, lieIndex },
    },
  );
  return {
    lobby: payload?.lobby || null,
    round: payload?.round || null,
    votingComplete: Boolean(payload?.votingComplete),
    rotatedSessionToken: payload?.rotatedSessionToken || '',
  };
}

export function toGamePlayers(onlinePlayers = []) {
  return onlinePlayers.map((player) => {
    const nextPlayer = {
      id: player.id,
      name: player.name,
      score: Math.max(0, Number(player?.score || 0)),
    };
    if (player && typeof player.color === 'string') nextPlayer.color = player.color;
    if (player && typeof player.personaId === 'string') nextPlayer.personaId = player.personaId;
    if (player && typeof player.personaBio === 'string') nextPlayer.personaBio = player.personaBio;
    if (player && typeof player.personaImageSrc === 'string') nextPlayer.personaImageSrc = player.personaImageSrc;
    return nextPlayer;
  });
}

export function createLobbyTransport({
  lobbyCode,
  playerId = '',
  sessionToken = '',
  onSnapshot = () => {},
  onEvent = () => {},
}) {
  if (typeof window === 'undefined' || !lobbyCode) {
    return {
      getSnapshot: () => null,
      syncSnapshot: async () => null,
      close: () => {},
    };
  }

  const normalizedCode = normalizeCode(lobbyCode);
  const normalizedPlayerId = String(playerId || '').trim();
  let currentSessionToken = String(sessionToken || '').trim();
  let closed = false;
  let lastSnapshot = null;
  const socket = io(lobbyServerOrigin() || undefined, {
    transports: ['websocket', 'polling'],
  });

  const pushSnapshot = (snapshot, source = 'socket') => {
    if (!snapshot || closed) return;
    lastSnapshot = snapshot;
    onSnapshot(snapshot, source);
  };

  const syncSnapshot = async () => {
    if (closed) return;
    try {
      const snapshot = await readLobbySnapshot(normalizedCode);
      if (!snapshot) {
        lastSnapshot = null;
        onSnapshot(null, 'sync');
        return null;
      }
      pushSnapshot(snapshot, 'sync');
      return snapshot;
    } catch (error) {
      onEvent({ type: 'sync-error', error }, 'sync');
      throw error;
    }
  };

  socket.on('connect', () => {
    if (closed) return;
    socket.emit('lobby:subscribe', {
      code: normalizedCode,
      playerId: normalizedPlayerId,
      sessionToken: currentSessionToken,
    });
    onEvent({ type: 'socket-connected', code: normalizedCode }, 'socket');
  });
  socket.on('connect_error', (error) => {
    if (closed) return;
    onEvent({ type: 'connect-error', error }, 'socket');
  });
  socket.on('lobby:snapshot', (snapshot) => {
    if (closed) return;
    if (!snapshot) {
      lastSnapshot = null;
      onSnapshot(null, 'socket');
      return;
    }
    pushSnapshot(snapshot, 'socket');
  });
  socket.on('party-chat:message', (message) => {
    if (closed || !message) return;
    onEvent({ type: 'party-chat-message', message }, 'socket');
  });
  socket.on('party-voice:activity', (payload) => {
    if (closed || !payload) return;
    onEvent({ type: 'party-voice-activity', payload }, 'socket');
  });
  socket.on('lobby:player-kicked', (payload) => {
    if (closed || !payload) return;
    onEvent({ type: 'player-kicked', payload }, 'socket');
  });
  socket.on('lobby:player-removed', (payload) => {
    if (closed || !payload) return;
    onEvent({ type: 'player-removed', payload }, 'socket');
  });
  socket.on('lobby:closed', (payload) => {
    if (closed) return;
    onEvent({ type: 'lobby-closed', payload: payload || { code: normalizedCode } }, 'socket');
  });
  socket.emit('lobby:subscribe', {
    code: normalizedCode,
    playerId: normalizedPlayerId,
    sessionToken: currentSessionToken,
  });
  syncSnapshot().catch(() => {});

  return {
    getSnapshot: () => lastSnapshot,
    syncSnapshot,
    updateSessionToken: (nextToken = '') => {
      currentSessionToken = String(nextToken || '').trim();
      if (closed) return;
      socket.emit('lobby:subscribe', {
        code: normalizedCode,
        playerId: normalizedPlayerId,
        sessionToken: currentSessionToken,
      });
    },
    sendPartyMessage: (payload = {}) => {
      if (closed) return;
      socket.emit('party-chat:message', {
        code: normalizedCode,
        playerId: normalizedPlayerId,
        sessionToken: currentSessionToken,
        ...payload,
      });
    },
    setVoiceActivity: ({ playerId, isTalking } = {}) => {
      if (closed) return;
      socket.emit('party-voice:activity', {
        code: normalizedCode,
        playerId,
        sessionToken: currentSessionToken,
        isTalking: Boolean(isTalking),
      });
    },
    close: () => {
      if (closed) return;
      closed = true;
      socket.emit('lobby:unsubscribe', { code: normalizedCode });
      socket.off('connect');
      socket.off('connect_error');
      socket.off('lobby:snapshot');
      socket.off('party-chat:message');
      socket.off('party-voice:activity');
      socket.off('lobby:player-kicked');
      socket.off('lobby:player-removed');
      socket.off('lobby:closed');
      socket.disconnect();
    },
  };
}
