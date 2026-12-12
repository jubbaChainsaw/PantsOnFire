import { randomBytes, randomInt } from 'node:crypto';
import { normalizeCode } from '../normalizeCode.js';
import {
  LOBBY_CAS_LUA,
  LOBBY_DELETE_LUA,
  LOBBY_UNLOCK_LUA,
  casConflict,
  createLobbyCoordinator,
} from './lobbyLock.js';
import { toCanonicalThemeName } from '../../src/data/themeAliases.js';
import {
  completeOneWordTurnForPlayer,
  hydrateOneWordFields,
  initializeOneWordPhase,
  maybeTimeoutOneWordTurn,
} from '../oneWordRound.js';
import {
  allPlayersSubmittedTwoTruths,
  applyTwoTruthsVotingResolution,
  buildTwoTruthsAuthoritativeRound,
  finalizeTwoTruthsPresentations,
  isTwoTruthsVoteMatrixComplete,
  mergeTwoTruthsAuthorVote,
  sanitizeTwoTruthsPublicRound,
} from '../twoTruthsOnline.js';
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId } from '../../src/prompts/promptId.js';
import { pickPrompt } from '../../src/prompts/promptPicker.js';
import { buildBoxOnFireRound } from '../../src/rounds/boxOnFire/buildBoxOnFireRound.js';
import { buildLayerPool, isBoxOnFireAvailable } from '../../src/rounds/boxOnFire/layerPool.js';
import { MASHUP_LAYER_MANIFESTS } from '../../src/data/generatedMashupLayerManifests.js';
import {
  createLobbyHistory,
  ingestPlayerHistory,
  restoreServerHistory,
  toPickerHistory,
} from '../../src/prompts/lobbyHistoryMerge.js';
import { clearLobbyChatContext } from '../lobbyChatContext.js';

const LOBBY_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOBBY_CODE_LENGTH = 6;
const MAX_RECENT_PROMPT_KEYS = 6;
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 12;
const DEFAULT_LOBBY_IDLE_TTL_MS = Math.max(
  1000 * 60 * 30,
  Number(process.env.LOBBY_IDLE_TTL_MS || 1000 * 60 * 60 * 24) || 1000 * 60 * 60 * 24
);
const ROUND_REVEAL_PHASES = new Set(['liar-reveal', 'results', 'final', 'twotruths-reveal']);
const DEFAULT_LOBBY_SETTINGS = {
  themeName: 'Default',
  mode: 'classic',
  winCondition: 'rounds',
  pointsToWin: 15,
  roundsPerPlayer: 1,
  themeCardStyle: 'classic',
  allowFriendsJoinLobby: false,
  inviteUsernames: [],
  roundTypeIds: ['prompt'],
  adultMode: false,
};

export const ONLINE_ROUND_TYPE_IDS = Object.freeze(['prompt', 'boxonfire']);

export function sanitizeRoundTypeIds(raw) {
  const list = Array.isArray(raw)
    ? raw.map((value) => String(value || '').trim()).filter((value) => ONLINE_ROUND_TYPE_IDS.includes(value))
    : [];
  const unique = [...new Set(list)];
  return unique.length ? unique : ['prompt'];
}

export function chooseServerRoundTypeId(settings = {}, roundNumber = 1, pool = null) {
  const ids = sanitizeRoundTypeIds(settings?.roundTypeIds)
    .filter((id) => id !== 'boxonfire' || isBoxOnFireAvailable(pool));
  if (!ids.length) return 'prompt';
  return ids[(Math.max(1, Math.floor(Number(roundNumber) || 1)) - 1) % ids.length];
}

function createLayerPoolGetter(manifests) {
  const cache = new Map();
  return (adultMode = false) => {
    const key = adultMode ? 'adult' : 'family';
    if (!cache.has(key)) cache.set(key, buildLayerPool(manifests, { adultMode }));
    return cache.get(key);
  };
}

const SERVER_BANNED_WORD_FILLERS = [
  'bluff',
  'sus',
  'vibe',
  'nervous',
  'awkward',
  'shifty',
  'dramatic',
  'sneaky',
  'confident',
  'clueless',
];

const HOT_SEAT_CATEGORIES = buildDefaultHotSeatCategories();

function buildHotSeatPool(adultMode = false) {
  const pool = [];
  for (const category of HOT_SEAT_CATEGORIES) {
    for (const prompt of category.prompts || []) {
      if (!adultMode && prompt.adultOnly) continue;
      pool.push({
        id: makePromptId(category.id, prompt),
        prompt,
        category,
      });
    }
  }
  return pool;
}

function serializePromptHistory(history) {
  return {
    seenPromptIds: [...(history?.seen || [])],
    blockedPromptIds: [...(history?.blocked || [])],
  };
}

function lobbyForPersistence(lobby) {
  if (!lobby || typeof lobby !== 'object') return lobby;
  const persisted = {
    ...lobby,
    promptHistory: serializePromptHistory(lobby.promptHistory),
  };
  const ordered = { rev: Number(persisted.rev || 0) };
  for (const [key, value] of Object.entries(persisted)) {
    if (key === 'rev') continue;
    ordered[key] = value;
  }
  return ordered;
}

function nowIso() {
  return new Date().toISOString();
}

function randomId(prefix = 'id') {
  return `${prefix}-${randomBytes(6).toString('hex')}-${Date.now().toString(36)}`;
}

// Session tokens are bearer credentials: they must come from a CSPRNG and be
// long enough that online guessing is infeasible.
function randomSessionToken() {
  return `sess-${randomBytes(24).toString('base64url')}`;
}

function generateLobbyCode() {
  let code = '';
  for (let i = 0; i < LOBBY_CODE_LENGTH; i += 1) {
    code += LOBBY_CODE_CHARS[randomInt(LOBBY_CODE_CHARS.length)];
  }
  return code;
}

function capText(value, max) {
  return String(value || '').trim().slice(0, max);
}

function safePersonaImageSrc(value) {
  const src = capText(value, 240);
  if (!src.startsWith('/assets/') || src.includes('..') || src.includes('\\')) return '';
  return src;
}

function safePlayerColor(value) {
  const color = capText(value, 16);
  if (!color) return '';
  return /^#?[0-9a-fA-F]{3,8}$/.test(color) ? color : '';
}

function allocateDisplayName(name, players, exceptId = '') {
  const base = capText(name, 28) || 'Player';
  const taken = new Set(
    (Array.isArray(players) ? players : [])
      .filter((player) => String(player?.id || '') !== String(exceptId || ''))
      .map((player) => String(player?.name || '').trim().toLowerCase())
      .filter(Boolean),
  );
  if (!taken.has(base.toLowerCase())) return capText(base, 32);
  let suffix = 2;
  let candidate = fitSuffixedName(base, suffix);
  while (taken.has(candidate.toLowerCase())) {
    suffix += 1;
    candidate = fitSuffixedName(base, suffix);
  }
  return candidate;
}

function fitSuffixedName(base, suffix) {
  const tail = ` (${suffix})`;
  const room = Math.max(1, 32 - tail.length);
  return `${String(base || 'Player').slice(0, room)}${tail}`;
}

function sanitizePlayer(raw = {}, { fallbackName = 'Player', forceHost = false } = {}) {
  const normalizedScore = Number(raw.score);
  const personaId = capText(raw.personaId, 64).replace(/[^a-z0-9_-]/gi, '');
  return {
    id: randomId('opl'),
    name: capText(raw.name || fallbackName, 32) || capText(fallbackName, 32) || 'Player',
    clientId: capText(raw.clientId, 80),
    isHost: forceHost ? true : Boolean(raw.isHost),
    isReady: Boolean(raw.isReady),
    joinedAt: raw.joinedAt || nowIso(),
    score: Number.isFinite(normalizedScore) ? Math.max(0, normalizedScore) : 0,
    color: safePlayerColor(raw.color),
    personaId,
    personaBio: capText(raw.personaBio, 200),
    personaImageSrc: safePersonaImageSrc(raw.personaImageSrc),
  };
}

function clampLobbyMaxPlayers(rawValue) {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return MAX_PLAYERS;
  return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Math.floor(parsed)));
}

function sanitizeLobbySettings(raw = {}) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LOBBY_SETTINGS, roundTypeIds: ['prompt'] };
  const winCondition = String(raw.winCondition || DEFAULT_LOBBY_SETTINGS.winCondition).trim();
  const pointsToWin = Number(raw.pointsToWin);
  const roundsPerPlayer = Number(raw.roundsPerPlayer);
  const inviteUsernames = Array.isArray(raw.inviteUsernames)
    ? raw.inviteUsernames
      .map((value) => String(value || '').trim())
      .filter(Boolean)
      .slice(0, 64)
    : [];
  return {
    themeName: String(raw.themeName || DEFAULT_LOBBY_SETTINGS.themeName).trim() || DEFAULT_LOBBY_SETTINGS.themeName,
    mode: 'classic',
    winCondition: winCondition === 'points' ? 'points' : 'rounds',
    pointsToWin: Number.isFinite(pointsToWin)
      ? Math.max(5, Math.min(50, Math.floor(pointsToWin)))
      : DEFAULT_LOBBY_SETTINGS.pointsToWin,
    roundsPerPlayer: Number.isFinite(roundsPerPlayer)
      ? Math.max(1, Math.min(6, Math.floor(roundsPerPlayer)))
      : DEFAULT_LOBBY_SETTINGS.roundsPerPlayer,
    themeCardStyle:
      String(raw.themeCardStyle || DEFAULT_LOBBY_SETTINGS.themeCardStyle).trim()
      === 'alt'
        ? 'alt'
        : 'classic',
    roundTypeIds: sanitizeRoundTypeIds(raw.roundTypeIds),
    adultMode: Boolean(raw.adultMode),
    allowFriendsJoinLobby: Boolean(raw.allowFriendsJoinLobby),
    inviteUsernames,
  };
}

function shuffle(items = []) {
  const clone = [...items];
  for (let i = clone.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone;
}

function pickRandom(items = []) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items[randomInt(items.length)];
}

function sanitizeServerBannedWords(categoryName, hint, main, imposter, words) {
  const forbidden = new Set(
    `${categoryName} ${hint} ${main} ${imposter}`
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
  const selected = [];
  const seen = new Set();
  const addWord = (word) => {
    if (selected.length >= 5) return;
    const normalized = String(word || '').trim().toLowerCase();
    if (!normalized || seen.has(normalized)) return;
    const parts = normalized.replace(/[^a-z0-9\s-]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!parts.length || parts.some((part) => forbidden.has(part))) return;
    seen.add(normalized);
    selected.push(String(word).trim());
  };
  (words || []).forEach(addWord);
  SERVER_BANNED_WORD_FILLERS.forEach(addWord);
  return selected.slice(0, 5);
}

function scoreRoundServer(players, round, votesByPlayerId = {}) {
  const tally = {};
  for (const voterId of Object.keys(votesByPlayerId || {})) {
    const votedFor = votesByPlayerId[voterId];
    if (!votedFor) continue;
    tally[votedFor] = (tally[votedFor] || 0) + 1;
  }
  const liarIds = round.imposterIds || [];
  const topVotes = Math.max(0, ...Object.values(tally));
  const caughtLiars = liarIds.filter((id) => (tally[id] || 0) > 0 && (tally[id] || 0) === topVotes);
  const imposterCaught = caughtLiars.length === liarIds.length;
  const roundGains = {};
  const roundBreakdown = {};
  const nextPlayers = players.map((player) => {
    let gain = 0;
    let voteHit = 0;
    let liarSurvived = 0;
    if (liarIds.includes(votesByPlayerId[player.id])) {
      gain += 1;
      voteHit = 1;
    }
    if (liarIds.includes(player.id) && !imposterCaught) {
      gain += 2;
      liarSurvived = 2;
    }
    roundGains[player.id] = gain;
    roundBreakdown[player.id] = { voteHit, liarSurvived };
    return { ...player, score: Math.max(0, Number(player.score || 0) + gain) };
  });
  return { nextPlayers, tally, imposterCaught, roundGains, roundBreakdown };
}

function normalizeRoundPhase(rawPhase, roundTypeId = 'prompt') {
  const phase = String(rawPhase || '').trim();
  const rt = String(roundTypeId || 'prompt').trim();
  if (phase === 'lobby-pending') return 'lobby-pending';
  if (phase === 'host-intro') return 'host-intro';
  if (phase === 'twotruths-input') return 'twotruths-input';
  if (phase === 'twotruths-voting') return 'twotruths-voting';
  if (phase === 'twotruths-reveal') return 'twotruths-reveal';
  if (phase === 'reveal') return 'reveal';
  if (phase === 'one-word') return 'one-word';
  if (phase === 'discussion') return 'discussion';
  if (phase === 'voting') return 'voting';
  if (phase === 'liar-reveal') return 'liar-reveal';
  if (phase === 'results') return 'results';
  if (phase === 'final') return 'final';
  if (rt === 'twotruths') return 'host-intro';
  return 'host-intro';
}

function getNextRoundPhase(currentPhase, roundTypeId = 'prompt') {
  const rt = String(roundTypeId || 'prompt').trim();
  if (rt === 'twotruths') {
    if (currentPhase === 'host-intro') return 'twotruths-input';
    if (currentPhase === 'twotruths-reveal') return 'results';
    return null;
  }
  if (currentPhase === 'host-intro') return 'reveal';
  if (currentPhase === 'reveal') return rt === 'boxonfire' ? 'discussion' : 'one-word';
  if (currentPhase === 'one-word') return 'discussion';
  if (currentPhase === 'discussion') return 'voting';
  if (currentPhase === 'liar-reveal') return 'results';
  return null;
}

function isOnlineGameComplete(lobby) {
  if (!lobby || lobby.status !== 'started') return false;
  const settings = lobby.settings || {};
  const players = Array.isArray(lobby.players) ? lobby.players : [];
  if (players.length < MIN_PLAYERS) return false;
  const winCondition = settings.winCondition === 'points' ? 'points' : 'rounds';
  if (winCondition === 'points') {
    const target = Math.max(5, Number(settings.pointsToWin) || 15);
    return players.some((player) => Number(player?.score || 0) >= target);
  }
  const roundsPerPlayer = Math.max(1, Number(settings.roundsPerPlayer) || 1);
  const totalRounds = players.length * roundsPerPlayer;
  const roundsDone = Number(lobby.roundCounter || 0) >= totalRounds;
  if (!roundsDone) return false;
  if (!lobby.activeRound) return true;
  const phase = normalizeRoundPhase(
    lobby.activeRound.phase,
    lobby.activeRound.roundTypeId,
  );
  return ['liar-reveal', 'twotruths-reveal', 'results', 'final'].includes(phase);
}

function normalizeVotes(votesByPlayerId, players = []) {
  if (!votesByPlayerId || typeof votesByPlayerId !== 'object') return {};
  const validVoterIds = new Set(players.map((player) => player.id));
  return Object.fromEntries(
    Object.entries(votesByPlayerId).filter(([voterId, targetId]) => {
      if (!validVoterIds.has(voterId)) return false;
      if (!targetId) return false;
      return validVoterIds.has(targetId);
    })
  );
}

function hydrateRound(rawRound, playerCount = 0) {
  if (!rawRound || typeof rawRound !== 'object') return null;
  const roundTypeId = String(rawRound.roundTypeId || 'prompt');
  const votesByPlayerId = rawRound.votesByPlayerId && typeof rawRound.votesByPlayerId === 'object'
    ? rawRound.votesByPlayerId
    : {};
  const submittedVotes = Object.values(votesByPlayerId).filter(Boolean).length;
  const hydrated = {
    ...rawRound,
    phase: normalizeRoundPhase(rawRound.phase, roundTypeId),
    phaseUpdatedAt: rawRound.phaseUpdatedAt || rawRound.createdAt || nowIso(),
    votesByPlayerId,
    voteCompletionCount: Math.max(0, Number(rawRound.voteCompletionCount ?? submittedVotes)),
    voteTargetCount: Math.max(1, Number(rawRound.voteTargetCount ?? playerCount ?? 1)),
    resolution: rawRound.resolution && typeof rawRound.resolution === 'object'
      ? rawRound.resolution
      : null,
  };
  hydrateOneWordFields(hydrated);
  return hydrated;
}

function buildHotSeatRound(lobby, roundNumber = 1) {
  const players = lobby.players || [];
  if (!players.length) return null;
  const pool = buildHotSeatPool(Boolean(lobby.settings?.adultMode));
  if (!pool.length) return null;
  const { history, currentGameIndex } = toPickerHistory(lobby.promptHistory, lobby.sessionPromptIds || []);
  const selected = pickPrompt({ pool, history, currentGameIndex });
  if (!selected?.prompt) return null;
  const liarIds = shuffle(players)
    .slice(0, Math.max(1, Math.min(1, players.length - 1)))
    .map((player) => player.id);
  const bannedWords = sanitizeServerBannedWords(
    selected.category.name,
    selected.prompt.hint,
    selected.prompt.main,
    selected.prompt.imposter,
    []
  );
  return {
    id: randomId('round'),
    createdAt: nowIso(),
    roundNumber,
    roundTypeId: 'prompt',
    roundTypeName: 'Hot Seat',
    roundTypeTagline: 'Classic clue-slinging. Keep it vague, keep it clean.',
    categoryId: selected.category.id,
    categoryLabel: selected.category.name,
    categoryEmoji: selected.category.emoji,
    promptKey: selected.id,
    hint: selected.prompt.hint,
    commonPrompt: selected.prompt.main,
    imposterPrompt: selected.prompt.imposter,
    aiPrompt: null,
    mediaPreviewLabel: null,
    mediaPackId: null,
    isAdultPrompt: Boolean(selected.prompt.adultOnly),
    bannedWords,
    mode: 'classic',
    imposterIds: liarIds,
    chooserId: pickRandom(players)?.id || players[0].id,
    leaderId: pickRandom(players)?.id || players[0].id,
    phase: 'host-intro',
    phaseUpdatedAt: nowIso(),
    votesByPlayerId: {},
    voteCompletionCount: 0,
    voteTargetCount: players.length,
    resolution: null,
    mediaByPlayerId: {},
    promptsByPlayerId: Object.fromEntries(
      players.map((player) => [
        player.id,
        liarIds.includes(player.id) ? selected.prompt.imposter : selected.prompt.main,
      ])
    ),
  };
}

function buildServerBoxRound(lobby, roundNumber, pool) {
  const players = lobby.players || [];
  const { history, currentGameIndex } = toPickerHistory(lobby.promptHistory, lobby.sessionPromptIds || []);
  const core = buildBoxOnFireRound({
    players,
    roundNumber,
    seed: randomInt(0, 0xffffffff),
    pool,
    history,
    currentGameIndex,
    hostLiarCount: 1,
  });
  if (!core) return null;
  return {
    id: randomId('round'),
    createdAt: nowIso(),
    ...core,
    chooserId: pickRandom(players)?.id || players[0].id,
    leaderId: pickRandom(players)?.id || players[0].id,
    grillData: { questionsPerPlayer: 0, micEnabled: false, ttsEnabled: false, transcript: [], askedCounts: {} },
    phase: 'host-intro',
    phaseUpdatedAt: nowIso(),
    votesByPlayerId: {},
    voteCompletionCount: 0,
    voteTargetCount: players.length,
    resolution: null,
  };
}

function buildAuthoritativeRound(lobby, roundNumber = 1, getLayerPool = null, forcedRoundTypeId = '') {
  const pool = getLayerPool ? getLayerPool(Boolean(lobby.settings?.adultMode)) : null;
  const chosen = forcedRoundTypeId === 'boxonfire' && isBoxOnFireAvailable(pool)
    ? 'boxonfire'
    : forcedRoundTypeId
      ? 'prompt'
      : chooseServerRoundTypeId(lobby.settings, roundNumber, pool);
  if (chosen === 'boxonfire') {
    const boxRound = buildServerBoxRound(lobby, roundNumber, pool);
    if (boxRound) return boxRound;
  }
  return buildHotSeatRound(lobby, roundNumber);
}

function recordRoundInSession(lobby, round) {
  const ids = [round.promptKey, ...(Array.isArray(round.layerHistoryIds) ? round.layerHistoryIds : [])].filter(Boolean);
  lobby.sessionPromptIds = [...(lobby.sessionPromptIds || []), ...ids];
  ingestPlayerHistory(lobby.promptHistory, { seenPromptIds: ids, blockedPromptIds: ids });
}

function toPublicRound(round) {
  if (!round || typeof round !== 'object') return null;
  const {
    promptsByPlayerId,
    mediaByPlayerId,
    votesByPlayerId,
    imposterIds,
    imposterPrompt,
    commonPrompt,
    pairsRevealImages,
    twoTruthsData,
    grillData,
    liarCount,
    boxesByPlayerId,
    layerHistoryIds,
    boxSeed,
    ...publicRound
  } = round;
  void liarCount;
  void boxSeed;
  const phase = normalizeRoundPhase(round.phase, round.roundTypeId);
  const base = { ...publicRound, phase };
  if (String(round.roundTypeId || '') === 'twotruths') {
    return sanitizeTwoTruthsPublicRound({
      ...base,
      commonPrompt,
      imposterIds,
      imposterPrompt,
      twoTruthsData,
    });
  }
  // Liar identity and the real/imposter prompt pair stay server-side until the
  // round reaches a reveal phase. Box on Fire boxes would leak the secret liar
  // count, and boxSeed would let a client rebuild every box, so the seed is never sent.
  if (ROUND_REVEAL_PHASES.has(phase)) {
    return {
      ...base,
      imposterIds: Array.isArray(imposterIds) ? [...imposterIds] : [],
      imposterPrompt: imposterPrompt ?? null,
      commonPrompt: commonPrompt ?? null,
      pairsRevealImages: pairsRevealImages ?? null,
      grillData: grillData ?? null,
      boxesByPlayerId: boxesByPlayerId ?? null,
      layerHistoryIds: Array.isArray(layerHistoryIds) ? [...layerHistoryIds] : [],
    };
  }
  return base;
}

export function applyBoxLeaver(round, leavingPlayerId) {
  if (!round || round.roundTypeId !== 'boxonfire') return { voided: false };
  if (ROUND_REVEAL_PHASES.has(normalizeRoundPhase(round.phase, round.roundTypeId))) return { voided: false };
  if (round.boxesByPlayerId) delete round.boxesByPlayerId[leavingPlayerId];
  if (round.promptsByPlayerId) delete round.promptsByPlayerId[leavingPlayerId];
  round.declareOrder = (round.declareOrder || []).filter((id) => id !== leavingPlayerId);
  const liarIds = round.imposterIds || [];
  if (!liarIds.includes(leavingPlayerId)) return { voided: false };
  round.imposterIds = liarIds.filter((id) => id !== leavingPlayerId);
  if (round.imposterIds.length) return { voided: false };
  round.voided = true;
  round.voidReason = 'liar-left';
  round.resolution = { tally: {}, imposterCaught: false, roundGains: {}, roundBreakdown: {}, voided: true, resolvedAt: nowIso() };
  round.phase = 'liar-reveal';
  round.phaseUpdatedAt = nowIso();
  return { voided: true };
}

function toPrivateRoundForPlayer(round, playerId) {
  if (!round || !playerId) return null;
  const phase = normalizeRoundPhase(round.phase, round.roundTypeId);
  if (String(round.roundTypeId || '') === 'twotruths') {
    const submissions = round.twoTruthsData?.submissionsByPlayerId || {};
    const mySubmission = submissions[playerId] ?? null;
    const promptText = round.commonPrompt || round.twoTruthsData?.promptText || '';
    return {
      roundId: round.id,
      roundNumber: round.roundNumber,
      prompt: promptText,
      mediaSrc: null,
      isImposter: false,
      hint: round.hint,
      bannedWords: Array.isArray(round.bannedWords) ? round.bannedWords : [],
      roundTypeId: round.roundTypeId,
      roundTypeName: round.roundTypeName,
      categoryLabel: round.categoryLabel,
      categoryEmoji: round.categoryEmoji,
      phase,
      voteCompletionCount: Number(round.voteCompletionCount || 0),
      voteTargetCount: Number(round.voteTargetCount || 0),
      currentVoteTargetId: String(round.votesByPlayerId?.[playerId] || ''),
      twoTruths: {
        mySubmission,
        inputPlayerIndex: Number(round.twoTruthsData?.inputPlayerIndex) || 0,
      },
    };
  }
  const prompt = round.promptsByPlayerId?.[playerId];
  if (typeof prompt !== 'string' || !prompt) return null;
  return {
    roundId: round.id,
    roundNumber: round.roundNumber,
    prompt,
    mediaSrc: round.mediaByPlayerId?.[playerId] || null,
    isImposter: Boolean((round.imposterIds || []).includes(playerId)),
    hint: round.hint,
    bannedWords: Array.isArray(round.bannedWords) ? round.bannedWords : [],
    roundTypeId: round.roundTypeId,
    roundTypeName: round.roundTypeName,
    categoryLabel: round.categoryLabel,
    categoryEmoji: round.categoryEmoji,
    promptKey: round.promptKey,
    phase,
    box: round.boxesByPlayerId?.[playerId] || null,
    declareOrder: Array.isArray(round.declareOrder) ? round.declareOrder : [],
    liarCountHint: round.liarCountHint || null,
    voteCompletionCount: Number(round.voteCompletionCount || 0),
    voteTargetCount: Number(round.voteTargetCount || 0),
    currentVoteTargetId: String(round.votesByPlayerId?.[playerId] || ''),
  };
}

function hydrateLobby(rawLobby) {
  if (!rawLobby || typeof rawLobby !== 'object') return null;
  if (rawLobby.status === 'reserving') return null;
  const code = normalizeCode(rawLobby.code);
  if (!code) return null;
  const createdAt = rawLobby.createdAt || nowIso();
  const players = Array.isArray(rawLobby.players) ? rawLobby.players : [];
  const playerSessions = rawLobby.playerSessions && typeof rawLobby.playerSessions === 'object'
    ? rawLobby.playerSessions
    : {};
  const roundCounterRaw = Number(rawLobby.roundCounter);
  return {
    code,
    rev: Number.isFinite(Number(rawLobby.rev)) ? Number(rawLobby.rev) : 0,
    status: rawLobby.status === 'started'
      ? 'started'
      : (rawLobby.status === 'ended' ? 'ended' : 'waiting'),
    hostName: capText(rawLobby.hostName || 'Host', 32) || 'Host',
    hostClientId: String(rawLobby.hostClientId || ''),
    hostAuthUserId: String(rawLobby.hostAuthUserId || '').trim(),
    altUnlockRecorded: Boolean(rawLobby.altUnlockRecorded),
    createdAt,
    updatedAt: rawLobby.updatedAt || createdAt,
    startedAt: rawLobby.startedAt || null,
    startedRevision: rawLobby.startedRevision || null,
    endedAt: rawLobby.endedAt || null,
    endedReason: String(rawLobby.endedReason || ''),
    endedWinnerId: String(rawLobby.endedWinnerId || ''),
    endedWinnerName: String(rawLobby.endedWinnerName || ''),
    endedWinnerScore: Math.max(0, Number(rawLobby.endedWinnerScore || 0)),
    maxPlayers: clampLobbyMaxPlayers(rawLobby.maxPlayers),
    settings: sanitizeLobbySettings(rawLobby.settings),
    players,
    playerSessions,
    activeRound: hydrateRound(rawLobby.activeRound, players.length),
    roundCounter: Number.isFinite(roundCounterRaw)
      ? Math.max(0, Math.floor(roundCounterRaw))
      : (Number(rawLobby.activeRound?.roundNumber) || 0),
    promptHistory: (() => {
      const history = createLobbyHistory();
      restoreServerHistory(history, rawLobby.promptHistory);
      return history;
    })(),
    sessionPromptIds: Array.isArray(rawLobby.sessionPromptIds)
      ? rawLobby.sessionPromptIds.filter((value) => typeof value === 'string')
      : [],
  };
}

export const PREVIOUS_TOKEN_GRACE_MS = 120_000;

function sessionEntryAccepts(entry, token, now = Date.now()) {
  if (!entry || !token) return '';
  if (entry.token === token && Number(entry.expiresAt) > now) return 'current';
  if (entry.previousToken && entry.previousToken === token && Number(entry.previousExpiresAt) > now) {
    return 'previous';
  }
  return '';
}

function createStoreHelpers({ sessionTokenTtlMs }) {
  function findPlayerIdBySessionToken(lobby, sessionToken) {
    if (!lobby?.playerSessions || !sessionToken) return null;
    return Object.keys(lobby.playerSessions)
      .find((playerId) => {
        const entry = lobby.playerSessions[playerId];
        return entry?.token === sessionToken || entry?.previousToken === sessionToken;
      }) || null;
  }

  function rotateSessionTokenForPlayer(lobby, playerId, { rotate = false } = {}) {
    if (!lobby.playerSessions || typeof lobby.playerSessions !== 'object') {
      lobby.playerSessions = {};
    }
    if (!playerId) return '';
    const now = Date.now();
    const existing = lobby.playerSessions[playerId] || null;
    if (!rotate && existing?.token && Number(existing.expiresAt) > now) {
      existing.expiresAt = now + sessionTokenTtlMs;
      return existing.token;
    }
    const token = randomSessionToken();
    lobby.playerSessions[playerId] = {
      token,
      issuedAt: now,
      expiresAt: now + sessionTokenTtlMs,
      previousToken: existing?.token || '',
      previousExpiresAt: existing?.token ? now + PREVIOUS_TOKEN_GRACE_MS : 0,
    };
    return token;
  }

  function getRoleForPlayer(lobby, playerId) {
    if (!lobby || !playerId) return 'player';
    const player = lobby.players.find((entry) => entry.id === playerId);
    return player?.isHost ? 'host' : 'player';
  }

  return {
    findPlayerIdBySessionToken,
    rotateSessionTokenForPlayer,
    sessionEntryAccepts,
    getRoleForPlayer,
  };
}

function buildStoreCore({
  kind,
  sessionTokenTtlMs,
  ensureUniqueCode,
  readLobbyRaw,
  writeLobbyRaw,
  removeLobbyRaw,
  shutdown = async () => {},
  getLayerPool = () => null,
  runLocked = async (_code, fn) => fn(),
}) {
  const helpers = createStoreHelpers({ sessionTokenTtlMs });
  let isPlayerConnectedHook = () => true;

  function applyOneWordTimeouts(lobby) {
    if (!lobby?.activeRound) return false;
    const result = maybeTimeoutOneWordTurn(lobby.activeRound, {
      isPlayerConnected: (playerId) =>
        isPlayerConnectedHook(String(lobby.code || ''), String(playerId || '')),
    });
    return Boolean(result.changed);
  }

  async function getLobby(code) {
    const normalized = normalizeCode(code);
    if (!normalized) return null;
    const raw = await readLobbyRaw(normalized);
    const lobby = hydrateLobby(raw);
    if (lobby && applyOneWordTimeouts(lobby)) {
      return runLocked(normalized, async () => {
        const fresh = hydrateLobby(await readLobbyRaw(normalized));
        if (!fresh) return null;
        if (!applyOneWordTimeouts(fresh)) return fresh;
        return saveLobby(fresh);
      });
    }
    return lobby;
  }

  async function saveLobby(nextLobby) {
    const lobby = hydrateLobby(nextLobby);
    if (!lobby) return null;
    const expectedRev = Number(lobby.rev || 0);
    lobby.rev = expectedRev + 1;
    lobby.updatedAt = nowIso();
    if (lobby.status === 'ended') clearLobbyChatContext(lobby.code);
    const wrote = await writeLobbyRaw(lobby.code, lobbyForPersistence(lobby), { expectedRev });
    if (wrote === false) throw casConflict();
    return lobby;
  }

  async function deleteLobby(code, { expectedRev } = {}) {
    const normalized = normalizeCode(code);
    if (!normalized) return false;
    clearLobbyChatContext(normalized);
    const removed = await removeLobbyRaw(normalized, { expectedRev });
    if (removed === false && expectedRev !== undefined) throw casConflict();
    return removed;
  }

  async function createLobby({
    hostPlayer,
    hostName,
    maxPlayers,
    settings,
    hostAuthUserId = '',
    seenPromptIds,
    blockedPromptIds,
  } = {}) {
    const code = await ensureUniqueCode();
    return runLocked(code, async () => {
    const reserved = await readLobbyRaw(code);
    if (reserved && reserved.status && reserved.status !== 'reserving') {
      const existing = hydrateLobby(reserved);
      const host = existing?.players?.find((player) => player.isHost) || existing?.players?.[0] || null;
      return {
        lobby: existing,
        player: host,
        sessionToken: existing?.playerSessions?.[host?.id]?.token || '',
      };
    }
    const createdAt = nowIso();
    const host = sanitizePlayer(hostPlayer, { fallbackName: hostName || 'Host', forceHost: true });
    host.name = allocateDisplayName(host.name, []);
    const promptHistory = createLobbyHistory();
    ingestPlayerHistory(promptHistory, { seenPromptIds, blockedPromptIds });
    const lobby = {
      code,
      rev: Number(reserved?.rev || 0),
      status: 'waiting',
      hostName: capText(host.name, 32) || 'Host',
      hostClientId: host.clientId || '',
      hostAuthUserId: String(hostAuthUserId || '').trim(),
      altUnlockRecorded: false,
      createdAt,
      updatedAt: createdAt,
      startedAt: null,
      startedRevision: null,
      endedAt: null,
      endedReason: '',
      endedWinnerId: '',
      endedWinnerName: '',
      endedWinnerScore: 0,
      maxPlayers: clampLobbyMaxPlayers(maxPlayers),
      settings: sanitizeLobbySettings(settings),
      players: [host],
      playerSessions: {},
      activeRound: null,
      roundCounter: 0,
      promptHistory,
      sessionPromptIds: [],
    };
    lobby.playerSessions[host.id] = {
      token: randomSessionToken(),
      issuedAt: Date.now(),
      expiresAt: Date.now() + sessionTokenTtlMs,
    };
    const saved = await saveLobby(lobby);
    return {
      lobby: saved,
      player: host,
      sessionToken: saved?.playerSessions?.[host.id]?.token || lobby.playerSessions[host.id].token,
    };
    });
  }

  async function upsertPlayer(code, playerInput, providedSessionToken = '', historyPayload = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'started') return { error: 'already-started' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    const incoming = sanitizePlayer(playerInput);
    // Joins may never grant host status; the host seat is created server-side
    // in createLobby and reclaiming it requires the resume flow.
    incoming.isHost = false;
    incoming.score = 0;
    const existingByClient = lobby.players.find(
      (player) => player.clientId && player.clientId === incoming.clientId
    );
    if (existingByClient) {
      // Reclaiming an existing seat requires proof of ownership: player ids and
      // clientIds are visible to the whole lobby, so matching them alone would
      // let any member (or anyone with the code) hijack another player's seat
      // and session.
      const token = String(providedSessionToken || '').trim();
      const sessionEntry = lobby.playerSessions?.[existingByClient.id] || null;
      const tokenValid = Boolean(helpers.sessionEntryAccepts(sessionEntry, token));
      if (!tokenValid) {
        return { error: 'client-id-in-use' };
      }
      const merged = {
        ...existingByClient,
        name: allocateDisplayName(incoming.name, lobby.players, existingByClient.id),
        color: incoming.color || existingByClient.color,
        personaId: incoming.personaId || existingByClient.personaId,
        personaBio: incoming.personaBio || existingByClient.personaBio,
        personaImageSrc: incoming.personaImageSrc || existingByClient.personaImageSrc,
      };
      lobby.players = lobby.players.map((player) => (player.id === merged.id ? merged : player));
      ingestPlayerHistory(lobby.promptHistory, historyPayload);
      const sessionToken = helpers.rotateSessionTokenForPlayer(lobby, merged.id, { rotate: true });
      await saveLobby(lobby);
      return { lobby, player: merged, sessionToken };
    }
    if (lobby.players.length >= clampLobbyMaxPlayers(lobby.maxPlayers)) {
      return { error: 'lobby-full', maxPlayers: clampLobbyMaxPlayers(lobby.maxPlayers) };
    }
    // Never trust a caller-supplied id that collides with an existing player.
    incoming.name = allocateDisplayName(incoming.name, lobby.players);
    incoming.isReady = false;
    incoming.joinedAt = nowIso();
    lobby.players.push(incoming);
    ingestPlayerHistory(lobby.promptHistory, historyPayload);
    const sessionToken = helpers.rotateSessionTokenForPlayer(lobby, incoming.id, { rotate: true });
    await saveLobby(lobby);
    return { lobby, player: incoming, sessionToken };
  }

  async function setPlayerReady(code, playerId, sessionToken = '', isReady = true) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'started') return { error: 'lobby-already-started', lobby };
    if (lobby.status === 'ended') return { error: 'lobby-ended', lobby };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };
    const targetPlayer = Array.isArray(lobby.players)
      ? lobby.players.find((entry) => String(entry?.id || '') === normalizedPlayerId)
      : null;
    if (!targetPlayer) return { error: 'session-player-missing' };
    targetPlayer.isReady = Boolean(isReady);
    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    const totalCount = Array.isArray(lobby.players) ? lobby.players.length : 0;
    const readyCount = Array.isArray(lobby.players)
      ? lobby.players.filter((entry) => entry?.isReady === true).length
      : 0;
    await saveLobby(lobby);
    return {
      lobby,
      player: targetPlayer,
      sessionToken: rotatedSessionToken,
      totalCount,
      readyCount,
      allPlayersReady: totalCount > 0 && readyCount >= totalCount,
    };
  }

  async function removePlayer(code, playerId, options = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    const trusted = options?.trusted === true;
    if (!trusted) {
      const actorId = String(options?.actorPlayerId || playerId || '').trim();
      const validation = validatePlayerSession(lobby, options?.sessionToken, actorId);
      if (validation.error) return { error: validation.error };
      const removingSelf = validation.playerId === String(playerId || '').trim();
      if (!removingSelf && !validation.player?.isHost) return { error: 'host-only' };
    }
    if (typeof options?.stillConnected === 'function' && options.stillConnected()) {
      return { error: 'player-reconnected', lobby };
    }
    if (lobby.playerSessions) delete lobby.playerSessions[playerId];
    const leavingPlayer = lobby.players.find((player) => player.id === playerId) || null;
    const wasHost = Boolean(leavingPlayer?.isHost);
    lobby.players = lobby.players.filter((player) => player.id !== playerId);
    if (lobby.activeRound?.votesByPlayerId) {
      delete lobby.activeRound.votesByPlayerId[playerId];
      const activePlayerIds = new Set(lobby.players.map((player) => player.id));
      lobby.activeRound.votesByPlayerId = Object.fromEntries(
        Object.entries(lobby.activeRound.votesByPlayerId).filter(([, targetId]) => activePlayerIds.has(targetId))
      );
      lobby.activeRound.voteTargetCount = lobby.players.length;
      lobby.activeRound.voteCompletionCount = Object.values(lobby.activeRound.votesByPlayerId).filter(Boolean).length;
    }
    if (lobby.activeRound) applyBoxLeaver(lobby.activeRound, playerId);
    if (!lobby.players.length) {
      await deleteLobby(code, { expectedRev: Number(lobby.rev || 0) });
      return { lobby: null };
    }

    if (wasHost) {
      const nextHost = lobby.players[0] || null;
      if (!nextHost) {
        await deleteLobby(code, { expectedRev: Number(lobby.rev || 0) });
        return { lobby: null };
      }
      lobby.players = lobby.players.map((player, index) => ({
        ...player,
        isHost: index === 0 ? true : false,
      }));
      lobby.hostClientId = nextHost.clientId || '';
      lobby.hostName = nextHost.name || lobby.hostName || 'Host';
    } else {
      const hostStillPresent = lobby.players.some((player) => player.clientId === lobby.hostClientId && player.isHost);
      if (!hostStillPresent) {
        const fallbackHost = lobby.players[0] || null;
        if (!fallbackHost) {
          await deleteLobby(code, { expectedRev: Number(lobby.rev || 0) });
          return { lobby: null };
        }
        lobby.players = lobby.players.map((player, index) => ({
          ...player,
          isHost: index === 0 ? true : false,
        }));
        lobby.hostClientId = fallbackHost.clientId || '';
        lobby.hostName = fallbackHost.name || lobby.hostName || 'Host';
      }
    }
    if (lobby.status === 'started' && lobby.players.length < MIN_PLAYERS) {
      const rankedPlayers = [...lobby.players].sort((a, b) => {
        const scoreDiff = Number(b?.score || 0) - Number(a?.score || 0);
        if (scoreDiff !== 0) return scoreDiff;
        return String(a?.joinedAt || '').localeCompare(String(b?.joinedAt || ''));
      });
      const winner = rankedPlayers[0] || null;
      lobby.status = 'ended';
      lobby.endedAt = nowIso();
      lobby.endedReason = 'insufficient-players';
      lobby.endedWinnerId = String(winner?.id || '');
      lobby.endedWinnerName = String(winner?.name || '');
      lobby.endedWinnerScore = Math.max(0, Number(winner?.score || 0));
      lobby.activeRound = null;
    }
    await saveLobby(lobby);
    return { lobby };
  }

  async function resumePlayer(code, sessionToken, clientId = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    const token = String(sessionToken || '').trim();
    if (!token) return { error: 'session-token-required' };
    const playerId = helpers.findPlayerIdBySessionToken(lobby, token);
    if (!playerId) return { error: 'invalid-session-token' };
    const sessionEntry = lobby.playerSessions?.[playerId] || null;
    const acceptance = helpers.sessionEntryAccepts(sessionEntry, token);
    if (!acceptance) {
      if (sessionEntry?.token === token) {
        if (lobby.playerSessions) delete lobby.playerSessions[playerId];
        await saveLobby(lobby);
        return { error: 'lobby-session-expired' };
      }
      return { error: 'invalid-session-token' };
    }
    const player = lobby.players.find((entry) => entry.id === playerId);
    if (!player) {
      if (lobby.playerSessions) delete lobby.playerSessions[playerId];
      await saveLobby(lobby);
      return { error: 'session-player-missing' };
    }
    if (clientId && player.clientId !== clientId) {
      player.clientId = clientId;
      if (player.isHost) lobby.hostClientId = clientId;
    }
    if (acceptance === 'previous') {
      await saveLobby(lobby);
      return { lobby, player, sessionToken: sessionEntry.token };
    }
    const nextToken = helpers.rotateSessionTokenForPlayer(lobby, playerId, { rotate: true });
    await saveLobby(lobby);
    return { lobby, player, sessionToken: nextToken };
  }

  function validatePlayerSession(lobby, sessionToken, expectedPlayerId = '') {
    const providedToken = String(sessionToken || '').trim();
    if (!providedToken) return { error: 'session-token-required' };
    const tokenPlayerId = helpers.findPlayerIdBySessionToken(lobby, providedToken);
    if (!tokenPlayerId) return { error: 'invalid-session-token' };
    if (expectedPlayerId && tokenPlayerId !== expectedPlayerId) return { error: 'invalid-session-token' };
    const sessionEntry = lobby.playerSessions?.[tokenPlayerId] || null;
    const acceptance = helpers.sessionEntryAccepts(sessionEntry, providedToken);
    if (!acceptance) {
      if (sessionEntry?.token === providedToken) {
        if (lobby.playerSessions) delete lobby.playerSessions[tokenPlayerId];
        return { error: 'session-token-expired' };
      }
      return { error: 'invalid-session-token' };
    }
    const player = lobby.players.find((entry) => entry.id === tokenPlayerId);
    if (!player) return { error: 'session-player-missing' };
    return { playerId: tokenPlayerId, player };
  }

  async function startLobby(code, hostClientId, sessionToken = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.hostClientId !== hostClientId) return { error: 'host-only' };
    const hostPlayer = lobby.players.find((player) => player.isHost);
    if (!hostPlayer) return { error: 'host-only' };
    const hostValidation = validatePlayerSession(lobby, sessionToken, hostPlayer.id);
    if (hostValidation.error === 'session-token-required') return { error: 'host-session-token-required' };
    if (hostValidation.error === 'invalid-session-token') return { error: 'token-rotation-required' };
    if (hostValidation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (hostValidation.error) return { error: hostValidation.error };
    if (lobby.players.length < MIN_PLAYERS) return { error: 'not-enough-players' };
    if (hostPlayer.isReady !== true) return { error: 'host-not-ready' };
    const readyPlayers = Array.isArray(lobby.players)
      ? lobby.players.filter((player) => player?.isReady === true)
      : [];
    if (readyPlayers.length < MIN_PLAYERS) {
      return {
        error: 'not-enough-ready-players',
        readyCount: readyPlayers.length,
        minPlayers: MIN_PLAYERS,
      };
    }
    let removedNotReady = [];
    if (readyPlayers.length !== lobby.players.length) {
      const readyPlayerIds = new Set(readyPlayers.map((player) => player.id));
      removedNotReady = lobby.players
        .filter((player) => !readyPlayerIds.has(player.id))
        .map((player) => ({ id: player.id, name: player.name || 'Player' }));
      lobby.players = readyPlayers;
      if (lobby.playerSessions && typeof lobby.playerSessions === 'object') {
        lobby.playerSessions = Object.fromEntries(
          Object.entries(lobby.playerSessions).filter(([playerId]) => readyPlayerIds.has(playerId))
        );
      }
    }
    if (lobby.status !== 'started') {
      lobby.status = 'started';
      lobby.startedAt = nowIso();
      lobby.startedRevision = randomId('start');
      lobby.endedAt = null;
      lobby.endedReason = '';
      lobby.endedWinnerId = '';
      lobby.endedWinnerName = '';
      lobby.endedWinnerScore = 0;
    }
    if (!lobby.activeRound) {
      lobby.activeRound = {
        id: randomId('round'),
        createdAt: nowIso(),
        roundNumber: 0,
        roundTypeId: 'lobby-pending',
        phase: 'lobby-pending',
        phaseUpdatedAt: nowIso(),
      };
      lobby.roundCounter = 0;
    }
    const rotatedHostToken = helpers.rotateSessionTokenForPlayer(lobby, hostPlayer.id);
    await saveLobby(lobby);
    return { lobby, sessionToken: rotatedHostToken, removedNotReady };
  }

  async function createNextRound(code, hostClientId, sessionToken = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (lobby.hostClientId !== hostClientId) return { error: 'host-only' };
    const hostPlayer = lobby.players.find((player) => player.isHost);
    if (!hostPlayer) return { error: 'host-only' };
    const hostValidation = validatePlayerSession(lobby, sessionToken, hostPlayer.id);
    if (hostValidation.error === 'session-token-required') return { error: 'host-session-token-required' };
    if (hostValidation.error === 'invalid-session-token') return { error: 'token-rotation-required' };
    if (hostValidation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (hostValidation.error) return { error: hostValidation.error };
    if (lobby.activeRound) {
      const p = normalizeRoundPhase(lobby.activeRound.phase, lobby.activeRound.roundTypeId);
      if (p === 'lobby-pending') {
        return {
          lobby,
          round: toPublicRound(lobby.activeRound),
          sessionToken: helpers.rotateSessionTokenForPlayer(lobby, hostPlayer.id),
        };
      }
      if (!['results', 'final', 'twotruths-reveal'].includes(p)) {
        return { error: 'round-not-finished' };
      }
    }

    const nextRoundNumber = Math.max(1, Number(lobby.roundCounter || 0) + 1);
    const nextRound = {
      id: randomId('round'),
      createdAt: nowIso(),
      roundNumber: nextRoundNumber,
      roundTypeId: 'lobby-pending',
      phase: 'lobby-pending',
      phaseUpdatedAt: nowIso(),
    };
    lobby.activeRound = nextRound;
    lobby.roundCounter = nextRoundNumber;

    const rotatedHostToken = helpers.rotateSessionTokenForPlayer(lobby, hostPlayer.id);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(nextRound),
      sessionToken: rotatedHostToken,
    };
  }

  async function configureOnlineRound(code, hostClientId, sessionToken = '', payload = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (lobby.hostClientId !== hostClientId) return { error: 'host-only' };
    const hostPlayer = lobby.players.find((player) => player.isHost);
    if (!hostPlayer) return { error: 'host-only' };
    const hostValidation = validatePlayerSession(lobby, sessionToken, hostPlayer.id);
    if (hostValidation.error === 'session-token-required') return { error: 'host-session-token-required' };
    if (hostValidation.error === 'invalid-session-token') return { error: 'token-rotation-required' };
    if (hostValidation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (hostValidation.error) return { error: hostValidation.error };

    const active = lobby.activeRound;
    if (!active || normalizeRoundPhase(active.phase, active.roundTypeId) !== 'lobby-pending') {
      return { error: 'round-already-configured' };
    }
    const requestedRoundTypeId = String(payload.roundTypeId || '').trim();
    const roundTypeId = requestedRoundTypeId || 'prompt';
    const categoryId = String(payload.categoryId || 'sports').trim() || 'sports';
    const preferredPromptKey = String(payload.promptKey || '').trim();
    const rc = Number(lobby.roundCounter);
    const roundNumber = Number.isFinite(rc) && rc >= 1 ? rc : 1;

    let nextRound = null;
    if (roundTypeId === 'twotruths') {
      nextRound = buildTwoTruthsAuthoritativeRound(
        lobby.players,
        roundNumber,
        lobby.recentPromptKeys || [],
        categoryId,
        preferredPromptKey,
      );
    } else {
      nextRound = buildAuthoritativeRound(lobby, roundNumber, getLayerPool, requestedRoundTypeId);
    }
    if (!nextRound) return { error: 'round-generation-failed' };
    lobby.activeRound = nextRound;
    lobby.roundCounter = roundNumber;
    recordRoundInSession(lobby, nextRound);
    lobby.recentPromptKeys = [...(lobby.recentPromptKeys || []), nextRound.promptKey]
      .filter(Boolean)
      .slice(-MAX_RECENT_PROMPT_KEYS);
    const rotatedHostToken = helpers.rotateSessionTokenForPlayer(lobby, hostPlayer.id);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(nextRound),
      sessionToken: rotatedHostToken,
    };
  }

  async function submitTwoTruthsSubmission(code, playerId, sessionToken = '', submission = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };

    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    if (round.roundTypeId !== 'twotruths') return { error: 'not-two-truths-round' };
    if (round.phase !== 'twotruths-input') return { error: 'twotruths-input-not-active' };

    const players = lobby.players;
    const idx = Math.max(0, Number(round.twoTruthsData?.inputPlayerIndex) || 0);
    const expected = players[idx];
    if (!expected || expected.id !== normalizedPlayerId) return { error: 'not-your-turn' };

    const sub = submission && typeof submission === 'object' ? submission : {};
    const items = Array.isArray(sub.items) ? sub.items.map((t) => String(t || '').trim()).slice(0, 3) : [];
    const lieRaw = sub.lieIndex;
    const lieIdx = Number(lieRaw);
    if (items.length !== 3 || !items.every(Boolean)) return { error: 'twotruths-invalid-items' };
    if (!Number.isFinite(lieIdx) || lieIdx < 0 || lieIdx > 2) return { error: 'twotruths-invalid-lie-index' };
    if (sub.burnedOut) return { error: 'twotruths-invalid-items' };

    const baseData = round.twoTruthsData || {};
    const nextSubs = {
      ...(baseData.submissionsByPlayerId || {}),
      [normalizedPlayerId]: {
        items,
        lieIndex: lieIdx,
        timedOut: Boolean(sub.timedOut),
        burnedOut: false,
      },
    };
    if (idx < players.length - 1) {
      round.twoTruthsData = {
        ...baseData,
        submissionsByPlayerId: nextSubs,
        inputPlayerIndex: idx + 1,
      };
    } else {
      round.twoTruthsData = {
        ...baseData,
        submissionsByPlayerId: nextSubs,
        inputPlayerIndex: idx,
        votesByVoterId: {},
      };
      const withPres = finalizeTwoTruthsPresentations(lobby.activeRound);
      lobby.activeRound = withPres;
      lobby.activeRound.phase = 'twotruths-voting';
      lobby.activeRound.phaseUpdatedAt = nowIso();
    }
    // Bump whenever input turn advances inside twotruths-input so clients that only listen to
    // lobby snapshots (phase + phaseUpdatedAt signature) re-sync inputPlayerIndex.
    if (round.phase === 'twotruths-input') {
      round.phaseUpdatedAt = nowIso();
    }

    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(lobby.activeRound),
      sessionToken: rotatedSessionToken,
    };
  }

  async function submitTwoTruthsAuthorVote(
    code,
    playerId,
    sessionToken = '',
    authorId = '',
    lieIndex = 0,
  ) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    const normalizedAuthorId = String(authorId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    if (!normalizedAuthorId) return { error: 'vote-target-required' };
    if (normalizedAuthorId === normalizedPlayerId) return { error: 'vote-target-invalid' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };

    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    if (round.roundTypeId !== 'twotruths') return { error: 'not-two-truths-round' };
    if (round.phase !== 'twotruths-voting') return { error: 'twotruths-voting-not-active' };

    const playerIds = new Set(lobby.players.map((player) => player.id));
    if (!playerIds.has(normalizedAuthorId)) return { error: 'vote-target-invalid' };

    const idx = Number(lieIndex);
    if (!Number.isFinite(idx) || idx < 0 || idx > 2) return { error: 'twotruths-invalid-lie-index' };

    round.twoTruthsData = round.twoTruthsData || {};
    const nextVotes = mergeTwoTruthsAuthorVote(
      round.twoTruthsData.votesByVoterId || {},
      normalizedPlayerId,
      normalizedAuthorId,
      idx,
    );
    round.twoTruthsData.votesByVoterId = nextVotes;
    round.phaseUpdatedAt = nowIso();

    if (isTwoTruthsVoteMatrixComplete(lobby.players, nextVotes)) {
      applyTwoTruthsVotingResolution(lobby, round);
    }

    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(lobby.activeRound),
      votingComplete: Boolean(round.resolution),
      sessionToken: rotatedSessionToken,
    };
  }

  async function advanceRoundPhase(code, playerId, sessionToken = '', options = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };
    if (!validation.player?.isHost) return { error: 'host-only' };

    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    const expectedPhase = String(options?.expectedPhase || '').trim();
    const requestId = String(options?.requestId || '').trim();
    if (
      (expectedPhase && expectedPhase !== round.phase)
      || (requestId && requestId === String(round.lastPhaseRequestId || ''))
    ) {
      return {
        lobby,
        round: toPublicRound(round),
        phase: round.phase,
        sessionToken: lobby.playerSessions?.[normalizedPlayerId]?.token || '',
        idempotent: true,
      };
    }
    if (requestId) round.lastPhaseRequestId = requestId;

    if (String(round.roundTypeId || '') === 'twotruths') {
      if (round.phase === 'twotruths-input') {
        if (!allPlayersSubmittedTwoTruths(round, lobby.players)) {
          return { error: 'twotruths-submissions-incomplete' };
        }
        let working = { ...round };
        working = finalizeTwoTruthsPresentations(working);
        working.phase = 'twotruths-voting';
        working.phaseUpdatedAt = nowIso();
        working.twoTruthsData = {
          ...(working.twoTruthsData || {}),
          votesByVoterId: {},
        };
        lobby.activeRound = working;
      } else if (round.phase === 'twotruths-voting') {
        if (!isTwoTruthsVoteMatrixComplete(lobby.players, round.twoTruthsData?.votesByVoterId || {})) {
          return { error: 'voting-incomplete' };
        }
        if (!round.resolution) {
          applyTwoTruthsVotingResolution(lobby, round);
        }
      } else if (round.phase === 'twotruths-reveal') {
        round.phase = 'results';
        round.phaseUpdatedAt = nowIso();
      } else {
        const nextPhase = getNextRoundPhase(round.phase, round.roundTypeId);
        if (!nextPhase) return { error: 'invalid-round-phase' };
        round.phase = nextPhase;
        round.phaseUpdatedAt = nowIso();
        if (nextPhase === 'one-word') {
          initializeOneWordPhase(round, lobby.players);
        }
        if (nextPhase === 'voting') {
          round.votesByPlayerId = {};
          round.voteCompletionCount = 0;
          round.voteTargetCount = lobby.players.length;
          round.resolution = null;
        }
      }
      const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
      await saveLobby(lobby);
      return {
        lobby,
        round: toPublicRound(lobby.activeRound),
        sessionToken: rotatedSessionToken,
      };
    }

    if (round.phase === 'voting') {
      const normalizedVotes = normalizeVotes(round.votesByPlayerId, lobby.players);
      round.votesByPlayerId = normalizedVotes;
      round.voteTargetCount = lobby.players.length;
      round.voteCompletionCount = Object.values(normalizedVotes).filter(Boolean).length;
      if (round.voteCompletionCount < round.voteTargetCount) {
        return { error: 'voting-incomplete' };
      }
      if (!round.resolution) {
        const resolution = scoreRoundServer(lobby.players, round, normalizedVotes);
        lobby.players = resolution.nextPlayers;
        round.resolution = {
          tally: resolution.tally,
          imposterCaught: resolution.imposterCaught,
          roundGains: resolution.roundGains,
          roundBreakdown: resolution.roundBreakdown,
          resolvedAt: nowIso(),
        };
      }
      round.phase = 'liar-reveal';
      round.phaseUpdatedAt = nowIso();
      const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
      await saveLobby(lobby);
      return {
        lobby,
        round: toPublicRound(round),
        sessionToken: rotatedSessionToken,
      };
    }

    const nextPhase = getNextRoundPhase(round.phase, round.roundTypeId);
    if (!nextPhase) return { error: 'invalid-round-phase' };
    round.phase = nextPhase;
    round.phaseUpdatedAt = nowIso();
    if (nextPhase === 'one-word') {
      initializeOneWordPhase(round, lobby.players);
    }
    if (nextPhase === 'voting') {
      round.votesByPlayerId = {};
      round.voteCompletionCount = 0;
      round.voteTargetCount = lobby.players.length;
      round.resolution = null;
    }
    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(round),
      sessionToken: rotatedSessionToken,
    };
  }

  async function submitOneWordTurn(code, playerId, sessionToken = '', payload = {}) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };

    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    if (round.phase !== 'one-word') return { error: 'one-word-not-active' };

    const action = String(payload.action || '').trim();
    let turnResult;
    if (action === 'typed') {
      turnResult = completeOneWordTurnForPlayer(round, normalizedPlayerId, {
        word: payload.word,
      });
    } else if (action === 'done') {
      turnResult = completeOneWordTurnForPlayer(round, normalizedPlayerId, { spoken: true });
    } else {
      return { error: 'invalid-one-word-action' };
    }
    if (turnResult.error) return { error: turnResult.error };

    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(round),
      sessionToken: rotatedSessionToken,
      phase: round.phase,
    };
  }

  async function submitRoundVote(code, playerId, targetPlayerId, sessionToken = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    const normalizedTargetId = String(targetPlayerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    if (!normalizedTargetId) return { error: 'vote-target-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };
    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    if (round.phase !== 'voting') return { error: 'voting-not-active' };
    const playerIds = new Set(lobby.players.map((player) => player.id));
    if (!playerIds.has(normalizedTargetId) || normalizedTargetId === normalizedPlayerId) {
      return { error: 'vote-target-invalid' };
    }
    const normalizedVotes = normalizeVotes(round.votesByPlayerId, lobby.players);
    normalizedVotes[normalizedPlayerId] = normalizedTargetId;
    round.votesByPlayerId = normalizedVotes;
    round.voteTargetCount = lobby.players.length;
    round.voteCompletionCount = Object.values(normalizedVotes).filter(Boolean).length;
    if (round.voteCompletionCount >= round.voteTargetCount) {
      const resolution = scoreRoundServer(lobby.players, round, normalizedVotes);
      lobby.players = resolution.nextPlayers;
      round.resolution = {
        tally: resolution.tally,
        imposterCaught: resolution.imposterCaught,
        roundGains: resolution.roundGains,
        roundBreakdown: resolution.roundBreakdown,
        resolvedAt: nowIso(),
      };
      round.phase = 'liar-reveal';
      round.phaseUpdatedAt = nowIso();
    }
    const rotatedSessionToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(round),
      voteAccepted: true,
      votingComplete: Boolean(round.resolution),
      sessionToken: rotatedSessionToken,
    };
  }

  async function closeRoundVoting(code, playerId, sessionToken = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error) return { error: validation.error };
    if (!validation.player?.isHost) return { error: 'host-only' };
    const round = lobby.activeRound;
    round.phase = normalizeRoundPhase(round.phase, round.roundTypeId);
    if (round.phase !== 'voting') return { error: 'voting-not-active' };
    const normalizedVotes = normalizeVotes(round.votesByPlayerId, lobby.players);
    round.votesByPlayerId = normalizedVotes;
    round.voteCompletionCount = Object.values(normalizedVotes).filter(Boolean).length;
    round.voteTargetCount = round.voteCompletionCount;
    const resolution = scoreRoundServer(lobby.players, round, normalizedVotes);
    lobby.players = resolution.nextPlayers;
    round.resolution = {
      tally: resolution.tally,
      imposterCaught: resolution.imposterCaught,
      roundGains: resolution.roundGains,
      roundBreakdown: resolution.roundBreakdown,
      resolvedAt: nowIso(),
      closedEarly: true,
    };
    round.phase = 'liar-reveal';
    round.phaseUpdatedAt = nowIso();
    const nextToken = helpers.rotateSessionTokenForPlayer(lobby, normalizedPlayerId);
    await saveLobby(lobby);
    return {
      lobby,
      round: toPublicRound(round),
      votingComplete: true,
      sessionToken: nextToken,
      phase: round.phase,
    };
  }

  async function getCurrentRound(code) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    return {
      lobby,
      round: toPublicRound(lobby.activeRound),
    };
  }

  async function getPlayerRoundView(code, playerId, sessionToken) {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status === 'ended') return { error: 'lobby-ended' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    if (!lobby.activeRound) return { error: 'round-not-found' };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };
    const privateRound = toPrivateRoundForPlayer(lobby.activeRound, normalizedPlayerId);
    if (!privateRound) return { error: 'round-player-missing' };
    return {
      lobby,
      round: privateRound,
    };
  }

  async function completeHostedOnlineGame(code, playerId, sessionToken = '') {
    const lobby = await getLobby(code);
    if (!lobby) return { error: 'not-found' };
    if (lobby.status !== 'started') return { error: 'lobby-not-started' };
    const normalizedPlayerId = String(playerId || '').trim();
    if (!normalizedPlayerId) return { error: 'player-id-required' };
    const validation = validatePlayerSession(lobby, sessionToken, normalizedPlayerId);
    if (validation.error === 'session-token-expired') {
      await saveLobby(lobby);
      return { error: 'session-token-expired' };
    }
    if (validation.error) return { error: validation.error };
    const hostPlayer = lobby.players.find((entry) => entry.id === normalizedPlayerId);
    if (!hostPlayer?.isHost) return { error: 'host-required' };
    if (!lobby.hostAuthUserId) return { error: 'host-not-linked' };
    if (!isOnlineGameComplete(lobby)) return { error: 'game-not-complete' };
    const themeName =
      toCanonicalThemeName(lobby.settings?.themeName) ||
      String(lobby.settings?.themeName || 'Default').trim() ||
      'Default';
    const alreadyRecorded = Boolean(lobby.altUnlockRecorded);
    if (!alreadyRecorded) {
      lobby.altUnlockRecorded = true;
      await saveLobby(lobby);
    }
    return {
      ok: true,
      hostAuthUserId: lobby.hostAuthUserId,
      themeName,
      alreadyRecorded,
    };
  }

  function lockCode(fn) {
    return async (code, ...args) => runLocked(normalizeCode(code), () => fn(code, ...args));
  }

  return {
    kind,
    getLobby,
    saveLobby,
    createLobby,
    upsertPlayer: lockCode(upsertPlayer),
    setPlayerReady: lockCode(setPlayerReady),
    removePlayer: lockCode(removePlayer),
    resumePlayer: lockCode(resumePlayer),
    startLobby: lockCode(startLobby),
    configureOnlineRound: lockCode(configureOnlineRound),
    advanceRoundPhase: lockCode(advanceRoundPhase),
    submitOneWordTurn: lockCode(submitOneWordTurn),
    submitRoundVote: lockCode(submitRoundVote),
    closeRoundVoting: lockCode(closeRoundVoting),
    submitTwoTruthsSubmission: lockCode(submitTwoTruthsSubmission),
    submitTwoTruthsAuthorVote: lockCode(submitTwoTruthsAuthorVote),
    createNextRound: lockCode(createNextRound),
    getCurrentRound,
    getPlayerRoundView: lockCode(getPlayerRoundView),
    completeHostedOnlineGame: lockCode(completeHostedOnlineGame),
    deleteLobby: lockCode(deleteLobby),
    getRoleForPlayer: helpers.getRoleForPlayer,
    setOneWordConnectionChecker(fn) {
      if (typeof fn === 'function') {
        isPlayerConnectedHook = fn;
      }
    },
    shutdown,
  };
}

export function toClientSnapshot(lobby) {
  if (!lobby) return null;
  return {
    code: lobby.code,
    status: lobby.status,
    hostName: lobby.hostName,
    hostClientId: lobby.hostClientId,
    createdAt: lobby.createdAt,
    updatedAt: lobby.updatedAt,
    startedAt: lobby.startedAt || null,
    startedRevision: lobby.startedRevision || null,
    endedAt: lobby.endedAt || null,
    endedReason: String(lobby.endedReason || ''),
    endedWinnerId: String(lobby.endedWinnerId || ''),
    endedWinnerName: String(lobby.endedWinnerName || ''),
    endedWinnerScore: Math.max(0, Number(lobby.endedWinnerScore || 0)),
    maxPlayers: clampLobbyMaxPlayers(lobby.maxPlayers),
    settings: sanitizeLobbySettings(lobby.settings),
    players: lobby.players,
    activeRound: toPublicRound(lobby.activeRound),
    activeRoundRevision: lobby.activeRound?.id || null,
    roundCounter: Number(lobby.roundCounter || 0),
  };
}

export function createInMemoryLobbyStore({
  sessionTokenTtlMs = 1000 * 60 * 60 * 12,
  lobbyIdleTtlMs = DEFAULT_LOBBY_IDLE_TTL_MS,
  mashupLayerManifests = MASHUP_LAYER_MANIFESTS,
} = {}) {
  const lobbies = new Map();
  const { runLocked } = createLobbyCoordinator();
  async function ensureUniqueCode() {
    let attempts = 0;
    while (attempts < 50) {
      const code = generateLobbyCode();
      if (lobbies.has(code)) {
        attempts += 1;
        continue;
      }
      const now = new Date().toISOString();
      lobbies.set(code, {
        code,
        status: 'reserving',
        rev: 0,
        createdAt: now,
        updatedAt: now,
        players: [],
        playerSessions: {},
      });
      return code;
    }
    throw new Error('Unable to generate unique lobby code');
  }
  const sweepTimer = setInterval(() => {
    void (async () => {
      const cutoff = Date.now() - lobbyIdleTtlMs;
      for (const [code, lobby] of [...lobbies.entries()]) {
        const updatedAt = Date.parse(String(lobby?.updatedAt || lobby?.createdAt || '')) || 0;
        if (updatedAt >= cutoff) continue;
        await runLocked(code, async () => {
          const current = lobbies.get(code);
          const ts = Date.parse(String(current?.updatedAt || current?.createdAt || '')) || 0;
          if (!current || ts >= cutoff) return;
          lobbies.delete(code);
          clearLobbyChatContext(code);
        });
      }
    })();
  }, Math.min(lobbyIdleTtlMs, 1000 * 60 * 10));
  sweepTimer.unref?.();
  return buildStoreCore({
    kind: 'memory',
    sessionTokenTtlMs,
    ensureUniqueCode,
    runLocked,
    readLobbyRaw: async (code) => {
      const lobby = lobbies.get(code);
      return lobby ? structuredClone(lobby) : null;
    },
    writeLobbyRaw: async (code, lobby, { expectedRev } = {}) => {
      const current = lobbies.get(code);
      const expected = Number(expectedRev || 0);
      const currentRev = Number(current?.rev || 0);
      if (current && currentRev !== expected) return false;
      if (!current && expected !== 0) return false;
      lobbies.set(code, structuredClone(lobby));
      return true;
    },
    removeLobbyRaw: async (code, { expectedRev } = {}) => {
      if (expectedRev === undefined) return lobbies.delete(code);
      const current = lobbies.get(code);
      if (!current) return false;
      if (Number(current.rev || 0) !== Number(expectedRev)) return false;
      return lobbies.delete(code);
    },
    shutdown: async () => {
      clearInterval(sweepTimer);
    },
    getLayerPool: createLayerPoolGetter(mashupLayerManifests),
  });
}

export function createRedisLobbyStore({
  redis,
  keyPrefix = 'pof:lobby',
  sessionTokenTtlMs = 1000 * 60 * 60 * 12,
  lobbyIdleTtlMs = DEFAULT_LOBBY_IDLE_TTL_MS,
  mashupLayerManifests = MASHUP_LAYER_MANIFESTS,
} = {}) {
  if (!redis) throw new Error('Redis client is required');
  const lobbyTtlSeconds = Math.max(60, Math.floor(lobbyIdleTtlMs / 1000));
  function lobbyKey(code) {
    return `${keyPrefix}:${normalizeCode(code)}`;
  }
  async function evalLua(script, keys, args) {
    if (typeof redis.eval === 'function') {
      return redis.eval(script, { keys, arguments: args.map((value) => String(value)) });
    }
    return redis.sendCommand(['EVAL', script, String(keys.length), ...keys, ...args.map((value) => String(value))]);
  }
  async function ensureUniqueCode() {
    let attempts = 0;
    while (attempts < 50) {
      const code = generateLobbyCode();
      const now = new Date().toISOString();
      const reserved = JSON.stringify({
        code,
        status: 'reserving',
        rev: 0,
        createdAt: now,
        updatedAt: now,
        players: [],
        playerSessions: {},
      });
      const ok = await redis.set(lobbyKey(code), reserved, { NX: true, EX: lobbyTtlSeconds });
      if (ok) return code;
      attempts += 1;
    }
    throw new Error('Unable to generate unique lobby code');
  }
  const { runLocked } = createLobbyCoordinator({
    acquireDistributed: async (code) => {
      const token = randomBytes(16).toString('hex');
      const key = `${keyPrefix}:lock:${normalizeCode(code)}`;
      const ok = await redis.set(key, token, { NX: true, PX: 8000 });
      if (!ok) return null;
      return {
        async release() {
          await evalLua(LOBBY_UNLOCK_LUA, [key], [token]);
        },
      };
    },
  });
  return buildStoreCore({
    kind: 'redis',
    sessionTokenTtlMs,
    ensureUniqueCode,
    runLocked,
    readLobbyRaw: async (code) => {
      const raw = await redis.get(lobbyKey(code));
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
    writeLobbyRaw: async (code, lobby, { expectedRev } = {}) => {
      const result = await evalLua(LOBBY_CAS_LUA, [lobbyKey(code)], [
        Number(expectedRev || 0),
        JSON.stringify(lobby),
        lobbyTtlSeconds,
      ]);
      return Number(result) === 1;
    },
    removeLobbyRaw: async (code, { expectedRev } = {}) => {
      if (expectedRev === undefined) {
        const removed = await redis.del(lobbyKey(code));
        return removed > 0;
      }
      const result = await evalLua(LOBBY_DELETE_LUA, [lobbyKey(code)], [Number(expectedRev || 0)]);
      return Number(result) > 0;
    },
    shutdown: async () => {
      try {
        await redis.quit();
      } catch {}
    },
    getLayerPool: createLayerPoolGetter(mashupLayerManifests),
  });
}

