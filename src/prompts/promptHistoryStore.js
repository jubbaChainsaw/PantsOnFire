import { isValidPromptId } from './promptId.js';
import { BLOCK_GAMES, isPromptBlocked } from './promptPicker.js';

export const HISTORY_STORAGE_KEY = 'imposter-prompt-history-v1';
export const HISTORY_LIMIT = 5000;
export const HISTORY_VERSION = 1;

function defaultStorage() {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

function emptyState() {
  return {
    version: HISTORY_VERSION,
    currentGameIndex: 0,
    lastOnlineStartedRevision: '',
    entries: {},
  };
}

export function createPromptHistoryStore({
  storage = defaultStorage(),
  now = () => Date.now(),
  warn = (...args) => console.warn(...args),
} = {}) {
  let state = emptyState();

  function persist() {
    evict();
    try {
      storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      warn('[prompt-history] failed to save', error);
    }
  }

  function evict() {
    const ids = Object.keys(state.entries);
    if (ids.length <= HISTORY_LIMIT) return;
    ids.sort((a, b) => {
      const left = state.entries[a];
      const right = state.entries[b];
      return (left.seenAt - right.seenAt) || (left.gameIndex - right.gameIndex) || (a < b ? -1 : 1);
    });
    const drop = ids.length - HISTORY_LIMIT;
    for (let i = 0; i < drop; i += 1) delete state.entries[ids[i]];
  }

  function load() {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      state = emptyState();
      return state;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== HISTORY_VERSION || typeof parsed.entries !== 'object' || !parsed.entries) {
        warn('[prompt-history] ignoring unrecognised or corrupt history');
        state = emptyState();
        return state;
      }
      const entries = {};
      for (const [id, record] of Object.entries(parsed.entries)) {
        if (!isValidPromptId(id) || !record || typeof record !== 'object') continue;
        const gameIndex = Number(record.gameIndex);
        if (!Number.isFinite(gameIndex)) continue;
        entries[id] = { gameIndex, seenAt: Number(record.seenAt) || 0 };
      }
      state = {
        version: HISTORY_VERSION,
        currentGameIndex: Math.max(0, Number(parsed.currentGameIndex) || 0),
        lastOnlineStartedRevision: typeof parsed.lastOnlineStartedRevision === 'string'
          ? parsed.lastOnlineStartedRevision
          : '',
        entries,
      };
      evict();
      return state;
    } catch (error) {
      warn('[prompt-history] ignoring unrecognised or corrupt history', error);
      state = emptyState();
      return state;
    }
  }

  load();

  return {
    load,
    getCurrentGameIndex() {
      return state.currentGameIndex;
    },
    getHistoryMap() {
      return { ...state.entries };
    },
    beginGame() {
      state.currentGameIndex += 1;
      persist();
      return state.currentGameIndex;
    },
    noteOnlineGame(revision) {
      if (typeof revision !== 'string' || revision === '') return false;
      if (state.lastOnlineStartedRevision === revision) return false;
      state.lastOnlineStartedRevision = revision;
      state.currentGameIndex += 1;
      persist();
      return true;
    },
    recordSeen(promptId, { now: seenAt } = {}) {
      if (!isValidPromptId(promptId)) return;
      if (state.currentGameIndex < 1) state.currentGameIndex = 1;
      state.entries[promptId] = {
        gameIndex: state.currentGameIndex,
        seenAt: Number.isFinite(seenAt) ? seenAt : now(),
      };
      persist();
    },
    toLobbyPayload() {
      const seenPromptIds = Object.keys(state.entries);
      const blocked = seenPromptIds
        .filter((id) => isPromptBlocked(state.entries[id].gameIndex, state.currentGameIndex, BLOCK_GAMES))
        .sort((a, b) => {
          const left = state.entries[a];
          const right = state.entries[b];
          return (left.gameIndex - right.gameIndex) || (left.seenAt - right.seenAt) || (a < b ? -1 : 1);
        });
      return { seenPromptIds, blockedPromptIds: blocked };
    },
  };
}