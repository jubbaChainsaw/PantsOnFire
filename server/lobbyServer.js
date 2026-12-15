import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { AccessToken } from 'livekit-server-sdk';
import { createLobbyStore, toClientSnapshot } from './storage/index.js';
import { mountEntitlementsRoutes } from './entitlementsRoutes.js';
import { mountStripeBillingRoutes, mountStripeWebhook } from './stripeBillingRoutes.js';
import { mountPoFAuthRoutes } from './pofAuthRoutes.js';
import {
  createPoFAccountStore,
  ensurePoFAccountSchema,
} from './pofAccountStore.js';
import {
  createPostgresEntitlementsStore,
  ensurePoFEntitlementsSchema,
} from './pofEntitlementsStore.js';
import {
  createPostgresPlayerProfileStore,
  ensurePoFPlayerProfileSchema,
} from './pofPlayerProfileStore.js';
import {
  createMemoryReferralStore,
  createPostgresReferralStore,
  ensurePoFReferralSchema,
} from './pofReferralStore.js';
import { mountPlayerProfileRoutes } from './playerProfileRoutes.js';
import { mountReferralRoutes } from './referralRoutes.js';
import { createReferralHooks } from './referralService.js';
import { mountAltCardUnlockRoutes } from './altCardUnlockRoutes.js';
import { mountContentPackRoutes } from './contentPackRoutes.js';
import { mountAppInstallRoutes } from './appInstallRoutes.js';
import { assertMayHostLobby } from './hostingGate.js';
import { resolveAuthUserFromBearer, bindPoFAccountStore } from './resolveAuthUser.js';
import { filterProfanity, sanitizeDisplayName } from '../src/lib/profanityFilter.js';
import { appendLobbyChatMessage, clearLobbyChatContext } from './lobbyChatContext.js';
import {
  createModerationStore,
  ensureModerationSchema,
} from './moderationStore.js';
import { mountModerationRoutes } from './moderationRoutes.js';
import { mountAccountDeletionRoutes } from './accountDeletionRoutes.js';
import { createRateLimiter } from './rateLimit.js';
import { sendStoreError as sendMappedStoreError } from './http/errorMap.js';
import { LOBBY_JSON_LIMIT } from './http/bodyLimit.js';
import { normalizeCode, validateLobbyPlayerSession } from './lobbySession.js';

const PORT = Number(process.env.LOBBY_SERVER_PORT || process.env.PORT || 8787);
const CLIENT_ORIGINS_RAW = String(
  process.env.LOBBY_CLIENT_ORIGINS || process.env.LOBBY_CLIENT_ORIGIN || '*'
).trim();
const MIN_PLAYERS = 3;
const SESSION_TOKEN_TTL_MS = Number(process.env.LOBBY_SESSION_TOKEN_TTL_MS || 1000 * 60 * 60 * 12);
const DISCONNECT_GRACE_MS = Math.max(5000, Number(process.env.LOBBY_DISCONNECT_GRACE_MS || 60_000) || 60_000);
const LIVEKIT_URL = String(process.env.LIVEKIT_URL || '').trim();
const LIVEKIT_API_KEY = String(process.env.LIVEKIT_API_KEY || '').trim();
const LIVEKIT_API_SECRET = String(process.env.LIVEKIT_API_SECRET || '').trim();
const LIVEKIT_ROOM_PREFIX = String(process.env.LIVEKIT_ROOM_PREFIX || 'pof-lobby').trim() || 'pof-lobby';

function parseClientOrigins(rawValue) {
  const normalized = String(rawValue || '').trim();
  if (!normalized) return ['*'];
  const parts = normalized
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .map((part) => {
      const withoutQuotes = part.replace(/^['"]+|['"]+$/g, '');
      // Guard against accidental value formats like "LOBBY_CLIENT_ORIGINS=https://foo"
      // that can happen when pasting env vars from docs/dashboards.
      return withoutQuotes.replace(/^[A-Z0-9_]+\s*=\s*/i, '').trim();
    })
    .filter(Boolean);
  return parts.length ? parts : ['*'];
}

const CLIENT_ORIGINS = parseClientOrigins(CLIENT_ORIGINS_RAW);
const ALLOW_ALL_ORIGINS = CLIENT_ORIGINS.includes('*');

function escapeRegex(rawValue = '') {
  return String(rawValue).replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

function originMatchesRule(origin, rule) {
  const normalizedOrigin = String(origin || '').trim();
  const normalizedRule = String(rule || '').trim();
  if (!normalizedOrigin || !normalizedRule) return false;
  if (normalizedRule === '*') return true;
  if (!normalizedRule.includes('*')) return normalizedOrigin === normalizedRule;
  const regexPattern = `^${normalizedRule.split('*').map(escapeRegex).join('.*')}$`;
  try {
    return new RegExp(regexPattern).test(normalizedOrigin);
  } catch {
    return false;
  }
}

function isAllowedOrigin(origin) {
  if (ALLOW_ALL_ORIGINS) return true;
  if (!origin) return true;
  return CLIENT_ORIGINS.some((rule) => originMatchesRule(origin, rule));
}

function corsOriginHandler(origin, callback) {
  callback(null, isAllowedOrigin(origin));
}

function nowIso() {
  return new Date().toISOString();
}

function isLiveKitConfigured() {
  return Boolean(LIVEKIT_URL && LIVEKIT_API_KEY && LIVEKIT_API_SECRET);
}

function resolveVoiceRoomName(code) {
  return `${LIVEKIT_ROOM_PREFIX}-${normalizeCode(code)}`;
}

function sendStoreError(res, result, options = {}) {
  return sendMappedStoreError(res, result, {
    includeEndedLobby: true,
    toClientSnapshot,
    minPlayers: MIN_PLAYERS,
    ...options,
  });
}

const { store, kind: storeKind, close: closeStore, redisClient } = await createLobbyStore({
  sessionTokenTtlMs: SESSION_TOKEN_TTL_MS,
});

const e2eLobby = String(process.env.POF_E2E_LOBBY || '').trim() === '1';
const rateMax = (prodMax, e2eMax) => (e2eLobby ? e2eMax : prodMax);
const createLobbyLimiter = createRateLimiter({ windowMs: 60_000, max: rateMax(10, 80) });
const joinLobbyLimiter = createRateLimiter({ windowMs: 60_000, max: rateMax(20, 240) });
const resumeLimiter = createRateLimiter({ windowMs: 60_000, max: rateMax(30, 240) });
const lookupLimiter = createRateLimiter({ windowMs: 60_000, max: rateMax(60, 600) });
const voiceTokenLimiter = createRateLimiter({ windowMs: 60_000, max: 12 });
const appInstallTokenLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const mutationLimiter = createRateLimiter({ windowMs: 60_000, max: rateMax(120, 2000) });

// Entitlements: Postgres when DATABASE_URL is set; else Redis; else in-memory (local dev).
const entitlementsRedisPrefix = String(process.env.ENTITLEMENTS_REDIS_KEY_PREFIX || 'pof:entitlements').trim() || 'pof:entitlements';
const databaseUrl = String(process.env.DATABASE_URL || '').trim();
let pgPool = null;
if (databaseUrl) {
  const { default: pg } = await import('pg');
  pgPool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  await ensurePoFAccountSchema(pgPool);
  await ensurePoFEntitlementsSchema(pgPool);
  await ensurePoFPlayerProfileSchema(pgPool);
  await ensurePoFReferralSchema(pgPool);
}

let moderationStore = createModerationStore(pgPool);
if (pgPool) {
  await ensureModerationSchema(pgPool);
}

const accountStore = createPoFAccountStore(pgPool);
bindPoFAccountStore(accountStore);

let entitlementsStore;
if (pgPool) {
  entitlementsStore = createPostgresEntitlementsStore(pgPool);
} else if (redisClient) {
  entitlementsStore = {
    get: async (userId) => {
      const raw = await redisClient.get(`${entitlementsRedisPrefix}:${userId}`);
      if (!raw) return undefined;
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    set: async (userId, row) => {
      await redisClient.set(`${entitlementsRedisPrefix}:${userId}`, JSON.stringify(row));
    },
  };
} else {
  entitlementsStore = new Map();
}

const profileRedisPrefix =
  String(process.env.PROFILE_REDIS_KEY_PREFIX || 'pof:profile').trim() || 'pof:profile';
let playerProfileStore;
if (pgPool) {
  playerProfileStore = createPostgresPlayerProfileStore(pgPool);
} else if (redisClient) {
  playerProfileStore = {
    get: async (userId) => {
      const raw = await redisClient.get(`${profileRedisPrefix}:${userId}`);
      if (!raw) return undefined;
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    set: async (userId, profile) => {
      await redisClient.set(`${profileRedisPrefix}:${userId}`, JSON.stringify(profile));
      return profile;
    },
  };
} else {
  playerProfileStore = new Map();
}

let referralStore;
if (pgPool) {
  referralStore = createPostgresReferralStore(pgPool);
} else {
  referralStore = createMemoryReferralStore();
}

const referralHooks = createReferralHooks({ referralStore, playerProfileStore });

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: corsOriginHandler }));
mountStripeWebhook(app, { store: entitlementsStore, referralHooks });
app.use(express.json({ limit: LOBBY_JSON_LIMIT }));
mountPoFAuthRoutes(app, { accountStore });
mountEntitlementsRoutes(app, { store: entitlementsStore, referralHooks });
mountPlayerProfileRoutes(app, { store: playerProfileStore });
mountReferralRoutes(app, { referralStore, playerProfileStore });
mountAltCardUnlockRoutes(app, { store: playerProfileStore, lobbyStore: store });
mountContentPackRoutes(app, {
  entitlementStore: entitlementsStore,
  profileStore: playerProfileStore,
  referralStore,
});
mountAppInstallRoutes(app, { rateLimiter: appInstallTokenLimiter });
mountStripeBillingRoutes(app, { store: entitlementsStore, referralHooks });
mountAccountDeletionRoutes(app, {
  accountStore,
  profileStore: playerProfileStore,
  entitlementsStore,
  moderationStore,
  pgPool,
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: corsOriginHandler, methods: ['GET', 'POST'] },
});

mountModerationRoutes(app, {
  moderationStore,
  lobbyStore: store,
  io,
  broadcastSnapshot,
  broadcastLobbyClosed,
  evictPlayer: evictPlayerSockets,
  toClientSnapshot,
});

function roomName(code) {
  return `lobby:${normalizeCode(code)}`;
}

function broadcastSnapshot(code, lobby) {
  if (!lobby) return;
  io.to(roomName(code)).emit('lobby:snapshot', toClientSnapshot(lobby));
}

function broadcastLobbyClosed(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return;
  io.to(roomName(normalized)).emit('lobby:closed', {
    code: normalized,
    reason: 'ended',
  });
}

function presenceKey(code, playerId) {
  return `pof:presence:${normalizeCode(code)}:${String(playerId || '').trim()}`;
}

async function notePresence(code, playerId, socketId) {
  if (!redisClient || typeof redisClient.sAdd !== 'function') return;
  try {
    const key = presenceKey(code, playerId);
    await redisClient.sAdd(key, String(socketId));
    if (typeof redisClient.expire === 'function') await redisClient.expire(key, 120);
  } catch (error) {
    console.error('[lobby-server] presence note failed', error);
  }
}

async function clearPresence(code, playerId, socketId) {
  if (!redisClient || typeof redisClient.sRem !== 'function') return;
  try {
    await redisClient.sRem(presenceKey(code, playerId), String(socketId));
  } catch (error) {
    console.error('[lobby-server] presence clear failed', error);
  }
}

async function presenceStillHeld(code, playerId) {
  if (hasActiveSocketSubscription(code, playerId)) return true;
  if (!redisClient || typeof redisClient.sCard !== 'function') return false;
  try {
    const count = await redisClient.sCard(presenceKey(code, playerId));
    return Number(count) > 0;
  } catch {
    return false;
  }
}

function evictPlayerSockets(code, playerId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  const lobbySubscriptions = activeSocketSubscriptionsByLobbyCode.get(normalizedCode);
  const sockets = lobbySubscriptions?.get(normalizedPlayerId);
  for (const socketId of [...(sockets || [])]) {
    io.sockets.sockets.get(socketId)?.leave(roomName(normalizedCode));
    unregisterActiveSocketSubscription(normalizedCode, normalizedPlayerId, socketId);
    void clearPresence(normalizedCode, normalizedPlayerId, socketId);
  }
}

const disconnectTimersByLobbyCode = new Map();
const activeSocketSubscriptionsByLobbyCode = new Map();

function clearDisconnectGraceTimer(code, playerId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  if (!normalizedCode || !normalizedPlayerId) return;
  const lobbyTimers = disconnectTimersByLobbyCode.get(normalizedCode);
  if (!lobbyTimers) return;
  const existingTimer = lobbyTimers.get(normalizedPlayerId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    lobbyTimers.delete(normalizedPlayerId);
  }
  if (!lobbyTimers.size) {
    disconnectTimersByLobbyCode.delete(normalizedCode);
  }
}

function registerActiveSocketSubscription(code, playerId, socketId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  const normalizedSocketId = String(socketId || '').trim();
  if (!normalizedCode || !normalizedPlayerId || !normalizedSocketId) return;
  let lobbySubscriptions = activeSocketSubscriptionsByLobbyCode.get(normalizedCode);
  if (!lobbySubscriptions) {
    lobbySubscriptions = new Map();
    activeSocketSubscriptionsByLobbyCode.set(normalizedCode, lobbySubscriptions);
  }
  let playerSockets = lobbySubscriptions.get(normalizedPlayerId);
  if (!playerSockets) {
    playerSockets = new Set();
    lobbySubscriptions.set(normalizedPlayerId, playerSockets);
  }
  playerSockets.add(normalizedSocketId);
}

function unregisterActiveSocketSubscription(code, playerId, socketId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  const normalizedSocketId = String(socketId || '').trim();
  if (!normalizedCode || !normalizedPlayerId || !normalizedSocketId) return;
  const lobbySubscriptions = activeSocketSubscriptionsByLobbyCode.get(normalizedCode);
  if (!lobbySubscriptions) return;
  const playerSockets = lobbySubscriptions.get(normalizedPlayerId);
  if (!playerSockets) return;
  playerSockets.delete(normalizedSocketId);
  if (!playerSockets.size) {
    lobbySubscriptions.delete(normalizedPlayerId);
  }
  if (!lobbySubscriptions.size) {
    activeSocketSubscriptionsByLobbyCode.delete(normalizedCode);
  }
}

function hasActiveSocketSubscription(code, playerId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  if (!normalizedCode || !normalizedPlayerId) return false;
  const lobbySubscriptions = activeSocketSubscriptionsByLobbyCode.get(normalizedCode);
  if (!lobbySubscriptions) return false;
  const playerSockets = lobbySubscriptions.get(normalizedPlayerId);
  return Boolean(playerSockets && playerSockets.size > 0);
}

store.setOneWordConnectionChecker?.((code, playerId) =>
  hasActiveSocketSubscription(code, playerId),
);

function scheduleDisconnectGraceTimer(code, playerId) {
  const normalizedCode = normalizeCode(code);
  const normalizedPlayerId = String(playerId || '').trim();
  if (!normalizedCode || !normalizedPlayerId) return;
  clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
  let lobbyTimers = disconnectTimersByLobbyCode.get(normalizedCode);
  if (!lobbyTimers) {
    lobbyTimers = new Map();
    disconnectTimersByLobbyCode.set(normalizedCode, lobbyTimers);
  }
  const timeoutRef = setTimeout(async () => {
    let reschedule = false;
    try {
      if (await presenceStillHeld(normalizedCode, normalizedPlayerId)) {
        clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
        return;
      }
      const lobby = await store.getLobby(normalizedCode);
      if (!lobby) {
        clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
        return;
      }
      const stillPresent = Array.isArray(lobby.players)
        ? lobby.players.some((entry) => String(entry?.id || '') === normalizedPlayerId)
        : false;
      if (!stillPresent) {
        clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
        return;
      }
      if (await presenceStillHeld(normalizedCode, normalizedPlayerId)) {
        clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
        return;
      }
      const removed = await store.removePlayer(normalizedCode, normalizedPlayerId, {
        trusted: true,
        stillConnected: () => hasActiveSocketSubscription(normalizedCode, normalizedPlayerId),
      });
      if (removed?.error === 'lock-timeout') {
        reschedule = true;
        return;
      }
      if (removed?.error === 'player-reconnected' || removed?.error === 'not-found') {
        clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
        return;
      }
      if (removed?.error) return;
      if (removed?.lobby) {
        broadcastSnapshot(normalizedCode, removed.lobby);
        return;
      }
      broadcastLobbyClosed(normalizedCode);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('[lobby-server] disconnect grace removal failed', {
        code: normalizedCode,
        playerId: normalizedPlayerId,
        error,
      });
    } finally {
      clearDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
      if (reschedule) scheduleDisconnectGraceTimer(normalizedCode, normalizedPlayerId);
    }
  }, DISCONNECT_GRACE_MS);
  lobbyTimers.set(normalizedPlayerId, timeoutRef);
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'lobby-server',
    now: nowIso(),
    store: storeKind,
    voice: { enabled: isLiveKitConfigured() },
  });
});

app.post('/api/lobbies/:code/voice/token', voiceTokenLimiter, async (req, res) => {
  if (!isLiveKitConfigured()) {
    res.status(503).json({ error: 'voice-not-configured' });
    return;
  }
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const lobby = await store.getLobby(code);
  if (!lobby) {
    res.status(404).json({ error: 'lobby-not-found' });
    return;
  }
  const validation = validateLobbyPlayerSession(lobby, playerId, sessionToken);
  if (sendStoreError(res, validation)) return;
  const roomName = resolveVoiceRoomName(code);
  try {
    const accessToken = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: playerId,
      name: String(validation.player?.name || 'Player'),
      // Short-lived join window; the token only gates room entry, not an
      // established session, so this does not cut off active calls.
      ttl: '15m',
    });
    accessToken.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await accessToken.toJwt();
    res.json({
      token,
      url: LIVEKIT_URL,
      roomName,
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[lobby-server][voice] failed to issue token', error);
    res.status(500).json({ error: 'livekit-token-failed' });
  }
});

app.post('/api/lobbies', createLobbyLimiter, async (req, res) => {
  if (!assertMayHostLobby(req, res)) return;
  const hostName = String(req.body?.hostName || '').trim() || 'Host';
  const hostPlayer = req.body?.hostPlayer || {};
  const maxPlayers = Number(req.body?.maxPlayers);
  const settings = req.body?.settings && typeof req.body.settings === 'object'
    ? req.body.settings
    : {};
  let hostAuthUserId = '';
  const auth = await resolveAuthUserFromBearer(req);
  if (!auth.error) {
    hostAuthUserId = auth.userId;
  }
  const created = await store.createLobby({
    hostPlayer: {
      ...hostPlayer,
      name: sanitizeDisplayName(hostPlayer?.name || hostName),
    },
    hostName: sanitizeDisplayName(hostName),
    maxPlayers,
    settings,
    hostAuthUserId,
    seenPromptIds: req.body?.seenPromptIds,
    blockedPromptIds: req.body?.blockedPromptIds,
  });
  if (sendStoreError(res, created) || !created?.lobby) return;
  broadcastSnapshot(created.lobby.code, created.lobby);
  res.status(201).json({
    lobby: toClientSnapshot(created.lobby),
    player: created.player,
    sessionToken: created.sessionToken,
  });
});

app.get('/api/lobbies/:code', lookupLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const lobby = await store.getLobby(code);
  if (!lobby) {
    res.status(404).json({ error: 'lobby-not-found' });
    return;
  }
  res.json({ lobby: toClientSnapshot(lobby) });
});

app.post('/api/lobbies/:code/join', joinLobbyLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const incoming = req.body?.player || {};
  if (incoming?.name) {
    incoming.name = sanitizeDisplayName(incoming.name);
  }
  const sessionToken = String(req.body?.sessionToken || '');
  const joined = await store.upsertPlayer(code, incoming, sessionToken, {
    seenPromptIds: req.body?.seenPromptIds,
    blockedPromptIds: req.body?.blockedPromptIds,
  });
  if (sendStoreError(res, joined)) return;
  broadcastSnapshot(code, joined.lobby);
  if (joined?.player?.id) {
    clearDisconnectGraceTimer(code, joined.player.id);
  }
  res.json({
    lobby: toClientSnapshot(joined.lobby),
    player: joined.player,
    sessionToken: joined.sessionToken,
  });
});

app.post('/api/lobbies/:code/resume', resumeLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const sessionToken = String(req.body?.sessionToken || '');
  const clientId = String(req.body?.clientId || '');
  const result = await store.resumePlayer(code, sessionToken, clientId);
  if (sendStoreError(res, result)) return;
  broadcastSnapshot(code, result.lobby);
  if (result?.player?.id) {
    clearDisconnectGraceTimer(code, result.player.id);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    player: result.player,
    role: result.player?.isHost ? 'host' : 'player',
    sessionToken: result.sessionToken,
  });
});

app.post('/api/lobbies/:code/leave', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  if (!playerId) {
    res.status(400).json({ error: 'player-id-required' });
    return;
  }
  const result = await store.removePlayer(code, playerId, {
    sessionToken,
    actorPlayerId: playerId,
  });
  if (sendStoreError(res, result)) return;
  evictPlayerSockets(code, playerId);
  clearDisconnectGraceTimer(code, playerId);
  if (!result.lobby) {
    broadcastLobbyClosed(code);
    res.json({ lobby: null, removed: true });
    return;
  }
  broadcastSnapshot(code, result.lobby);
  res.json({ lobby: toClientSnapshot(result.lobby) });
});

app.post('/api/lobbies/:code/start', mutationLimiter, async (req, res) => {
  if (!assertMayHostLobby(req, res)) return;
  const code = normalizeCode(req.params.code);
  const hostClientId = String(req.body?.hostClientId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const result = await store.startLobby(code, hostClientId, sessionToken);
  if (sendStoreError(res, result)) return;
  for (const removed of result.removedNotReady || []) {
    evictPlayerSockets(code, removed.id);
    io.to(roomName(code)).emit('lobby:player-removed', {
      lobbyCode: code,
      playerId: removed.id,
      playerName: removed.name,
      reason: 'not-ready',
    });
  }
  broadcastSnapshot(code, result.lobby);
  res.json({
    lobby: toClientSnapshot(result.lobby),
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/configure', mutationLimiter, async (req, res) => {
  if (!assertMayHostLobby(req, res)) return;
  const code = normalizeCode(req.params.code);
  const hostClientId = String(req.body?.hostClientId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const payload = req.body?.round && typeof req.body.round === 'object' ? req.body.round : req.body || {};
  const result = await store.configureOnlineRound(code, hostClientId, sessionToken, payload);
  if (sendStoreError(res, result)) return;
  broadcastSnapshot(code, result.lobby);
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/two-truths/submit', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const submission = req.body?.submission && typeof req.body.submission === 'object' ? req.body.submission : {};
  const result = await store.submitTwoTruthsSubmission(code, playerId, sessionToken, submission);
  if (sendStoreError(res, result)) return;
  if (result.lobby) {
    broadcastSnapshot(code, result.lobby);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/two-truths/vote', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const authorId = String(req.body?.authorId || '');
  const lieIndex = req.body?.lieIndex;
  const result = await store.submitTwoTruthsAuthorVote(code, playerId, sessionToken, authorId, lieIndex);
  if (sendStoreError(res, result)) return;
  if (result.lobby) {
    broadcastSnapshot(code, result.lobby);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    votingComplete: Boolean(result.votingComplete),
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/ready', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const isReady = req.body?.ready !== false;
  const result = await store.setPlayerReady(code, playerId, sessionToken, isReady);
  if (sendStoreError(res, result)) return;
  broadcastSnapshot(code, result.lobby);
  res.json({
    lobby: toClientSnapshot(result.lobby),
    playerId: result.player?.id || '',
    playerReadyState: Boolean(result.player?.isReady),
    allPlayersReady: Boolean(result.allPlayersReady),
    rotatedSessionToken: result.sessionToken || '',
    readyCount: Number(result.readyCount || 0),
    totalCount: Number(result.totalCount || 0),
  });
});

app.get('/api/lobbies/:code/round', lookupLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const result = await store.getCurrentRound(code);
  if (sendStoreError(res, result)) return;
  res.json({
    round: result.round || null,
    activeRoundRevision: result.round?.id || null,
  });
});

function readPrivateRoundCredentials(req) {
  const headerToken = String(req.headers['x-pof-session'] || '').trim();
  const bodyToken = String(req.body?.sessionToken || '').trim();
  return {
    playerId: String(req.body?.playerId || req.query?.playerId || '').trim(),
    sessionToken: headerToken || bodyToken,
  };
}

async function handlePrivateRound(req, res) {
  const code = normalizeCode(req.params.code);
  const { playerId, sessionToken } = readPrivateRoundCredentials(req);
  const result = await store.getPlayerRoundView(code, playerId, sessionToken);
  if (sendStoreError(res, result)) return;
  res.json({
    round: result.round || null,
  });
}

app.get('/api/lobbies/:code/round/private', lookupLimiter, handlePrivateRound);
app.post('/api/lobbies/:code/round/private', lookupLimiter, handlePrivateRound);

app.post('/api/lobbies/:code/rounds/next', mutationLimiter, async (req, res) => {
  if (!assertMayHostLobby(req, res)) return;
  const code = normalizeCode(req.params.code);
  const hostClientId = String(req.body?.hostClientId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const result = await store.createNextRound(code, hostClientId, sessionToken);
  if (sendStoreError(res, result)) return;
  broadcastSnapshot(code, result.lobby);
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/phase/advance', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const expectedPhase = String(req.body?.expectedPhase || '');
  const requestId = String(req.body?.requestId || '');
  const result = await store.advanceRoundPhase(code, playerId, sessionToken, {
    expectedPhase,
    requestId,
  });
  if (sendStoreError(res, result)) return;
  if (result.lobby) {
    broadcastSnapshot(code, result.lobby);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    phase: result.phase || result.round?.phase || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/one-word', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const action = String(req.body?.action || '').trim();
  const word = req.body?.word;
  const result = await store.submitOneWordTurn(code, playerId, sessionToken, { action, word });
  if (sendStoreError(res, result)) return;
  if (result.lobby) {
    broadcastSnapshot(code, result.lobby);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    phase: result.phase || result.round?.phase || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

app.post('/api/lobbies/:code/round/votes', mutationLimiter, async (req, res) => {
  const code = normalizeCode(req.params.code);
  const playerId = String(req.body?.playerId || '');
  const targetId = String(req.body?.targetId || '');
  const sessionToken = String(req.body?.sessionToken || '');
  const result = req.body?.closeVoting === true
    ? await store.closeRoundVoting(code, playerId, sessionToken)
    : await store.submitRoundVote(code, playerId, targetId, sessionToken);
  if (sendStoreError(res, result)) return;
  if (result.lobby) {
    broadcastSnapshot(code, result.lobby);
  }
  res.json({
    lobby: toClientSnapshot(result.lobby),
    round: result.round || null,
    phase: result.phase || result.round?.phase || null,
    votingComplete: Boolean(result.votingComplete),
    results: result.results || null,
    rotatedSessionToken: result.sessionToken || '',
  });
});

io.on('connection', (socket) => {
  const subscriptions = new Map();
  let subscribeGeneration = 0;
  const buckets = new Map();

  function allow(name, limit, windowMs) {
    const now = Date.now();
    const stamps = (buckets.get(name) || []).filter((stamp) => now - stamp < windowMs);
    if (stamps.length >= limit) {
      buckets.set(name, stamps);
      return false;
    }
    stamps.push(now);
    buckets.set(name, stamps);
    return true;
  }

  function dropSubscription(code, playerId) {
    unregisterActiveSocketSubscription(code, playerId, socket.id);
    void clearPresence(code, playerId, socket.id);
    if (!hasActiveSocketSubscription(code, playerId)) {
      scheduleDisconnectGraceTimer(code, playerId);
    }
  }

  socket.on('lobby:subscribe', (payload = {}) => {
    void (async () => {
      const myGeneration = ++subscribeGeneration;
      try {
        if (!allow('subscribe', 20, 10_000)) return;
        const normalized = normalizeCode(payload.code);
        const playerId = String(payload.playerId || '').trim();
        const sessionToken = String(payload.sessionToken || '').trim();
        if (!normalized || !playerId || !sessionToken) return;
        const lobby = await store.getLobby(normalized);
        if (myGeneration !== subscribeGeneration || !socket.connected) return;
        const validation = validateLobbyPlayerSession(lobby, playerId, sessionToken);
        if (validation.error || myGeneration !== subscribeGeneration || !socket.connected) {
          if (validation.error) socket.emit('lobby:subscribe-error', { error: validation.error });
          return;
        }
        const previous = subscriptions.get(normalized);
        if (previous?.playerId && previous.playerId !== playerId) {
          unregisterActiveSocketSubscription(normalized, previous.playerId, socket.id);
          void clearPresence(normalized, previous.playerId, socket.id);
        }
        socket.join(roomName(normalized));
        if (myGeneration !== subscribeGeneration || !socket.connected) {
          socket.leave(roomName(normalized));
          return;
        }
        subscriptions.set(normalized, { playerId });
        registerActiveSocketSubscription(normalized, playerId, socket.id);
        await notePresence(normalized, playerId, socket.id);
        clearDisconnectGraceTimer(normalized, playerId);
        socket.emit('lobby:snapshot', toClientSnapshot(lobby));
      } catch (error) {
        console.error('[lobby-server] subscribe failed', error);
      }
    })();
  });

  socket.on('party-chat:message', (payload = {}) => {
    void (async () => {
      try {
        if (!allow('chat', 5, 10_000)) return;
        const normalizedCode = normalizeCode(payload.code);
        const normalizedPlayerId = String(payload.playerId || '').trim();
        const normalizedToken = String(payload.sessionToken || '').trim();
        const normalizedText = filterProfanity(String(payload.text || '').trim().slice(0, 280));
        if (!normalizedCode || !normalizedPlayerId || !normalizedToken || !normalizedText) return;
        const lobby = await store.getLobby(normalizedCode);
        if (!lobby) return;
        const validation = validateLobbyPlayerSession(lobby, normalizedPlayerId, normalizedToken);
        if (validation.error) return;
        const outbound = {
          id: randomUUID(),
          lobbyCode: normalizedCode,
          playerId: normalizedPlayerId,
          playerName: String(validation.player?.name || 'Player'),
          text: normalizedText,
          createdAt: nowIso(),
        };
        appendLobbyChatMessage(normalizedCode, outbound);
        io.to(roomName(normalizedCode)).emit('party-chat:message', outbound);
      } catch (error) {
        console.error('[lobby-server] chat failed', error);
      }
    })();
  });

  socket.on('party-voice:activity', (payload = {}) => {
    void (async () => {
      try {
        if (!allow('voice', 20, 10_000)) return;
        const normalizedCode = normalizeCode(payload.code);
        const normalizedPlayerId = String(payload.playerId || '').trim();
        const normalizedToken = String(payload.sessionToken || '').trim();
        if (!normalizedCode || !normalizedPlayerId || !normalizedToken) return;
        const lobby = await store.getLobby(normalizedCode);
        if (!lobby) return;
        const validation = validateLobbyPlayerSession(lobby, normalizedPlayerId, normalizedToken);
        if (validation.error) return;
        io.to(roomName(normalizedCode)).emit('party-voice:activity', {
          lobbyCode: normalizedCode,
          playerId: normalizedPlayerId,
          isTalking: Boolean(payload.isTalking),
          updatedAt: nowIso(),
        });
      } catch (error) {
        console.error('[lobby-server] voice activity failed', error);
      }
    })();
  });

  socket.on('lobby:unsubscribe', (payload = {}) => {
    try {
      const normalized = normalizeCode(payload.code);
      if (!normalized) return;
      subscribeGeneration += 1;
      socket.leave(roomName(normalized));
      const existing = subscriptions.get(normalized);
      subscriptions.delete(normalized);
      if (existing?.playerId) dropSubscription(normalized, existing.playerId);
    } catch (error) {
      console.error('[lobby-server] unsubscribe failed', error);
    }
  });

  socket.on('disconnect', () => {
    subscribeGeneration += 1;
    const entries = Array.from(subscriptions.entries());
    subscriptions.clear();
    for (const [code, subscription] of entries) {
      const playerId = String(subscription?.playerId || '').trim();
      if (!code || !playerId) continue;
      try {
        dropSubscription(code, playerId);
      } catch (error) {
        console.error('[lobby-server] disconnect handling failed', { code, playerId, error });
      }
    }
  });
});

process.on('unhandledRejection', (error) => {
  console.error('[lobby-server] unhandledRejection', error);
});

httpServer.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(
    `[lobby-server] listening on :${PORT} (store=${storeKind}) origins=${ALLOW_ALL_ORIGINS ? '*' : CLIENT_ORIGINS.join(',')}`
  );
});

const shutdownSignals = ['SIGINT', 'SIGTERM'];
shutdownSignals.forEach((signal) => {
  process.on(signal, async () => {
    try {
      await closeStore();
    } catch {}
    process.exit(0);
  });
});
