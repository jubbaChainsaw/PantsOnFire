# Never-Repeat Prompts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the in-game last-4 / last-6 prompt skip lists with one shared, test-driven picker so local and online play draw from the same Hot Seat pack pool, keep device history across games, and avoid prompts seen in the last two games, while giving unseen prompts (including new and DLC ones) a higher chance of being picked.

**Architecture:** A framework-free picker in `src/prompts/` is imported by both the Vite/React app and the Node lobby server. Prompt identity is a stable pack-id plus a hash of the normalised prompt text, not a list index. History lives only on the device (versioned `localStorage`). On lobby create or join the client sends two compact ID lists (seen and blocked); the server keeps an in-memory union for that lobby and runs the same picker over the same Hot Seat pool. Persistent server-side history is out of scope. Online still serves Hot Seat only; bringing every round type online is sub-project 2.

**Tech Stack:** Existing repo at `3a39254` on `main`. ESM JavaScript (`"type": "module"`), React app in `src/App.jsx`, Express lobby server in `server/lobbyServer.js` and `server/storage/lobbyStore.js`. Tests use dependency-free `node --test` via `npm test` (`node --test "tests/**/*.test.mjs"`), matching `tests/server/lobbyStore.test.mjs`.

## Global Constraints

- Work only on a feature branch, for example `cursor/never-repeat-prompts`. Open a pull request for Jubba's review. Do not push to `main`, merge, or deploy without Jubba's explicit approval.
- Follow TDD: write a failing test, run it and see it fail, write the minimal implementation, run it and see it pass, then commit.
- `BLOCK_GAMES = 2` and `UNSEEN_WEIGHT = 3` (seen weight `1`) are tunable constants in the picker module. Do not hard-code the numbers at call sites.
- History is per device, not per account or cross-device. Do not store player history durably on the server.
- Do not build the rest of the online round types (sub-project 2).
- Browser joiners already cannot start a lobby (`startLobby` is host-only in `server/storage/lobbyStore.js`). Keep that behaviour.
- The picker never throws. A non-empty pool always yields a prompt. An empty pool returns `null`, matching today's "no prompt available" path in `buildLocalRound`.
- Old-format history is ignored, not migrated. Corrupt storage resets to empty, logs a warning, and play continues.
- Do not commit secrets, tokens, or key files.

## Confirmed during planning (repo `main` at `3a39254`)

- Local play skips only `recentPromptKeys.slice(-4)` in `src/App.jsx` (`buildLocalRound` around line 1045, call site around line 9064) and `startGame` clears that list, so history does not survive a new game.
- Online play skips only the last 6 keys (`MAX_RECENT_PROMPT_KEYS = 6` in `server/storage/lobbyStore.js`) and draws from `SERVER_PROMPT_CATEGORIES` (5 categories times 4 prompts = 20 hardcoded Hot Seat prompts) in `buildAuthoritativeRound`.
- The real local Hot Seat pool is not the raw pack files alone. `src/data/categories.js` builds `DEFAULT_CATEGORIES` from `CATEGORY_PROMPT_PACKS` (50 packs in `src/data/packs/categoryPromptPacks.js`) and then replaces each pack's prompt list with short entity prompts plus `buildExpandedEntityPrompts(...)` from `src/data/guessableEntityPools.js` (50 regular + 50 adult per category). Online must use this same built pool, not the 20 hardcoded prompts and not the raw pack files in isolation.
- Theme names in lobby settings are cosmetic. They do not filter Hot Seat prompts. Picture-DLC packs apply to picture rounds, which are out of scope for online in this sub-project. Online therefore uses the full default Hot Seat pool, filtered only by `lobby.settings.adultMode`.
- Node ESM cannot today import `src/data/packs/categoryPromptPacks.js` or `src/data/categories.js`, because those files use extensionless relative imports (Vite accepts them; Node does not). Individual pack files such as `src/data/packs/party/promptRoundData.js` and `src/data/guessableEntityPools.js` (no imports) do load in Node. **No separate build step is required.** Task 5 adds `.js` extensions to the pack barrel and extracts a Node-safe builder that both `categories.js` and the lobby server import.
- Existing lobby tests in `tests/server/lobbyStore.test.mjs` do not assert hardcoded prompt text or `prompt::category::index` keys, so they should keep passing after the pool change.
- The test runner already picks up any new `tests/**/*.test.mjs` file. Do not add Jest, Vitest, or Playwright. The "two browser clients" integration from the spec is implemented as two simulated clients against `createInMemoryLobbyStore` (the same style as the existing lobby tests). `server/lobbyServer.js` calls `listen` on import, so do not import it from tests.

## File structure

**Create:**

- `src/prompts/promptId.js` — stable prompt IDs and ID validation.
- `src/prompts/promptPicker.js` — shared picker and tunable constants.
- `src/prompts/promptHistoryStore.js` — device history, cap/eviction, create/join payload helpers. Accepts an injectable storage object so tests do not need a browser.
- `src/prompts/lobbyHistoryMerge.js` — parse and union player history payloads for one lobby.
- `src/prompts/selectPromptFromOptions.js` — attach stable IDs to an already-filtered option list and pick one. Used by `buildLocalRound`.
- `src/data/buildDefaultHotSeatCategories.js` — the exact `DEFAULT_CATEGORIES` expansion, importable from Node and from the app.
- `tests/prompts/promptId.test.mjs`
- `tests/prompts/promptPicker.test.mjs`
- `tests/prompts/promptHistoryStore.test.mjs`
- `tests/prompts/lobbyHistoryMerge.test.mjs`
- `tests/prompts/selectPromptFromOptions.test.mjs`
- `tests/prompts/buildDefaultHotSeatCategories.test.mjs`
- `tests/prompts/promptPicker.simulation.test.mjs`
- `tests/server/lobbyStore.prompts.test.mjs`

**Modify:**

- `src/data/packs/categoryPromptPacks.js` — add `.js` extensions to the 34 pack imports so Node can load the barrel.
- `src/data/categories.js` — replace the inlined `DEFAULT_CATEGORIES` expansion with the shared builder.
- `src/App.jsx` — use the picker and persistent history; stop clearing history in `startGame`; send history on create/join; record online prompt IDs when a snapshot arrives.
- `src/online/lobbyTransport.js` — pass `seenPromptIds` and `blockedPromptIds` on create and join.
- `server/storage/lobbyStore.js` — drop `SERVER_PROMPT_CATEGORIES`, `SERVER_BANNED_WORD_BANK`, and `MAX_RECENT_PROMPT_KEYS`; ingest histories; pick from the shared pool.
- `server/lobbyServer.js` — forward the history lists from create and join request bodies into the store.
- `tests/server/lobbyStore.test.mjs` — only if a current assertion breaks; existing tests should not need prompt-text changes.

**Do not modify:** picture-round / DLC selection, account or entitlements code, or online support for non-Hot-Seat round types.

## Block window (planning decision)

`beginGame()` increments `currentGameIndex` (it starts at `0`, so the first game is `1`). A prompt last recorded at `lastSeenGameIndex` is blocked when:

    currentGameIndex - lastSeenGameIndex < BLOCK_GAMES

With `BLOCK_GAMES = 2` this excludes prompts used in the current game and the immediately previous game. Prompts from two or more games ago stay in the pool with weight `1`. This is a starting value and can be tuned after playtesting, as the spec allows.

## History payload (planning decision)

The approved spec says the client sends a compact list of IDs only, with no personal data, and that the 2-game block applies if any lobby member saw the prompt in their last 2 games. A single flat "all seen IDs" list cannot express the block window. The payload is therefore two ID arrays and nothing else:

    { seenPromptIds: string[], blockedPromptIds: string[] }

`seenPromptIds` is every remembered prompt ID, capped at 5,000. `blockedPromptIds` is the subset seen in that device's current block window, oldest first. No names, device IDs, or timestamps leave the device. The server unions both lists for the lobby. If every remaining prompt is blocked, it picks the blocked ID that appears earliest in those oldest-first lists (closest stand-in for "seen longest ago" without sending timestamps). IDs already picked in this lobby session are also treated as blocked for later rounds.

## ID format

    <packId>:<8-char lowercase fnv1a-32 hex>

Example: `sports:a1b2c3d4`. `packId` is the category or special-round pack id (already slug-shaped, such as `sports` or `internet-slang`). The hash is taken over `hint`, `main`, and `imposter` after Unicode NFKC, lowercasing, trimming, and collapsing whitespace. Validation pattern: `^[a-z0-9-]+:[0-9a-f]{8}$`.

`promptKey` on a built round becomes this stable ID (replacing `prompt::category::index` for newly picked prompts). Banned-word banks keyed on the old index format are left as they are; `sanitizeBannedWords` / `sanitizeServerBannedWords` already fall back to filler words, so play does not break.


---

### Task 1: Stable prompt IDs

**Files:**
- Create: `src/prompts/promptId.js`
- Test: `tests/prompts/promptId.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `normalizePromptText(value: unknown): string`
  - `fnv1a32Hex(value: string): string` — eight lowercase hex characters
  - `makePromptId(packId: string, prompt: { hint?: unknown, main?: unknown, imposter?: unknown }): string`
  - `isValidPromptId(value: unknown): boolean`
  - `PROMPT_ID_PATTERN: RegExp`

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePromptText,
  fnv1a32Hex,
  makePromptId,
  isValidPromptId,
  PROMPT_ID_PATTERN,
} from '../../src/prompts/promptId.js';

const basketball = { hint: 'Sports Link 1', main: 'Basketball', imposter: 'Baseball' };

test('normalizePromptText lowercases, trims, and collapses whitespace', () => {
  assert.equal(normalizePromptText('  Sports   LINK 1 '), 'sports link 1');
});

test('makePromptId is stable when the same prompt is reordered in a pool', () => {
  const idA = makePromptId('sports', basketball);
  const idB = makePromptId('sports', { ...basketball });
  assert.equal(idA, idB);
  assert.match(idA, PROMPT_ID_PATTERN);
  assert.equal(isValidPromptId(idA), true);
});

test('makePromptId changes when pack or text changes', () => {
  const base = makePromptId('sports', basketball);
  assert.notEqual(base, makePromptId('food', basketball));
  assert.notEqual(base, makePromptId('sports', { ...basketball, main: 'Tennis' }));
});

test('makePromptId is unchanged by hint capitalisation or extra spaces', () => {
  const idA = makePromptId('sports', basketball);
  const idB = makePromptId('sports', {
    hint: '  SPORTS   link 1 ',
    main: ' Basketball ',
    imposter: 'BASEBALL',
  });
  assert.equal(idA, idB);
});

test('isValidPromptId accepts only pack:hex8', () => {
  assert.equal(isValidPromptId('sports:deadbeef'), true);
  assert.equal(isValidPromptId('internet-slang:0123abcd'), true);
  assert.equal(isValidPromptId('prompt::sports::0'), false);
  assert.equal(isValidPromptId('sports:DEADBEEF'), false);
  assert.equal(isValidPromptId('Sports:deadbeef'), false);
  assert.equal(isValidPromptId(''), false);
  assert.equal(isValidPromptId(null), false);
});

test('fnv1a32Hex is deterministic and eight lowercase hex chars', () => {
  const hex = fnv1a32Hex('sports link 1\nbasketball\nbaseball');
  assert.match(hex, /^[0-9a-f]{8}$/);
  assert.equal(hex, fnv1a32Hex('sports link 1\nbasketball\nbaseball'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/promptId.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/prompts/promptId.js`.

- [ ] **Step 3: Write minimal implementation**

Create `src/prompts/promptId.js`:

```js
export const PROMPT_ID_PATTERN = /^[a-z0-9-]+:[0-9a-f]{8}$/;

export function normalizePromptText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function fnv1a32Hex(value) {
  let hash = 0x811c9dc5;
  const input = String(value ?? '');
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function makePromptId(packId, prompt = {}) {
  const pack = normalizePromptText(packId).replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  const material = [
    normalizePromptText(prompt.hint),
    normalizePromptText(prompt.main),
    normalizePromptText(prompt.imposter),
  ].join('\n');
  return `${pack}:${fnv1a32Hex(material)}`;
}

export function isValidPromptId(value) {
  return typeof value === 'string' && PROMPT_ID_PATTERN.test(value);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompts/promptId.test.mjs`

Expected: PASS (all tests).

- [ ] **Step 5: Commit**

```bash
git add src/prompts/promptId.js tests/prompts/promptId.test.mjs
git commit -m "feat: add stable pack-and-hash prompt IDs"
```

---

### Task 2: Shared prompt picker

**Files:**
- Create: `src/prompts/promptPicker.js`
- Test: `tests/prompts/promptPicker.test.mjs`

**Interfaces:**
- Consumes: the picker receives items that already have an `id`.
- Produces:
  - `BLOCK_GAMES = 2`
  - `UNSEEN_WEIGHT = 3`
  - `SEEN_WEIGHT = 1`
  - `isPromptBlocked(lastSeenGameIndex, currentGameIndex, blockGames = BLOCK_GAMES): boolean`
  - `pickPrompt({ pool, history, currentGameIndex, rng, blockGames, unseenWeight, seenWeight }): object | null`
  - `history` is an object map `{ [promptId]: { gameIndex: number, seenAt?: number } }`.
  - `rng` is a function that returns a number in `[0, 1)`, default `Math.random`.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_GAMES,
  UNSEEN_WEIGHT,
  SEEN_WEIGHT,
  isPromptBlocked,
  pickPrompt,
} from '../../src/prompts/promptPicker.js';

function item(id) {
  return { id, prompt: { hint: id, main: id, imposter: `${id}-decoy` } };
}

test('constants match the approved starting values', () => {
  assert.equal(BLOCK_GAMES, 2);
  assert.equal(UNSEEN_WEIGHT, 3);
  assert.equal(SEEN_WEIGHT, 1);
});

test('block window excludes the current game and the previous game only', () => {
  assert.equal(isPromptBlocked(5, 5), true);
  assert.equal(isPromptBlocked(4, 5), true);
  assert.equal(isPromptBlocked(3, 5), false);
  assert.equal(isPromptBlocked(1, 5), false);
});

test('pickPrompt returns null for an empty pool and does not throw', () => {
  assert.equal(pickPrompt({ pool: [], history: {}, currentGameIndex: 1 }), null);
  assert.equal(pickPrompt({ pool: null, history: {}, currentGameIndex: 1 }), null);
});

test('pickPrompt never returns a prompt seen inside the block window when another remains', () => {
  const pool = [item('sports:00000001'), item('sports:00000002')];
  const history = {
    'sports:00000001': { gameIndex: 4, seenAt: 1 },
  };
  const picked = pickPrompt({
    pool,
    history,
    currentGameIndex: 5,
    rng: () => 0,
  });
  assert.equal(picked.id, 'sports:00000002');
});

test('unknown history IDs are ignored', () => {
  const pool = [item('sports:00000001')];
  const history = { 'food:ffffffff': { gameIndex: 5, seenAt: 1 } };
  const picked = pickPrompt({ pool, history, currentGameIndex: 5, rng: () => 0 });
  assert.equal(picked.id, 'sports:00000001');
});

test('when every prompt is blocked, pickPrompt returns the one seen longest ago', () => {
  const pool = [item('sports:00000001'), item('sports:00000002'), item('sports:00000003')];
  const history = {
    'sports:00000001': { gameIndex: 5, seenAt: 30 },
    'sports:00000002': { gameIndex: 4, seenAt: 10 },
    'sports:00000003': { gameIndex: 5, seenAt: 20 },
  };
  const picked = pickPrompt({ pool, history, currentGameIndex: 5, rng: () => 0.99 });
  assert.equal(picked.id, 'sports:00000002');
});

test('over many seeded picks, unseen prompts appear about three times as often as seen ones', () => {
  const unseen = item('sports:0000000a');
  const seen = item('sports:0000000b');
  const pool = [unseen, seen];
  const history = { 'sports:0000000b': { gameIndex: 1, seenAt: 1 } };
  const currentGameIndex = 10;
  const counts = { 'sports:0000000a': 0, 'sports:0000000b': 0 };
  let seed = 0x12345678;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const iterations = 10000;
  for (let i = 0; i < iterations; i += 1) {
    const picked = pickPrompt({ pool, history, currentGameIndex, rng });
    counts[picked.id] += 1;
  }
  const ratio = counts['sports:0000000a'] / counts['sports:0000000b'];
  assert.ok(ratio > 2.5 && ratio < 3.5, `expected ~3:1 unseen:seen, got ${ratio}`);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/promptPicker.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/prompts/promptPicker.js`.

- [ ] **Step 3: Write minimal implementation**

Create `src/prompts/promptPicker.js`:

```js
export const BLOCK_GAMES = 2;
export const UNSEEN_WEIGHT = 3;
export const SEEN_WEIGHT = 1;

export function isPromptBlocked(lastSeenGameIndex, currentGameIndex, blockGames = BLOCK_GAMES) {
  if (!Number.isFinite(lastSeenGameIndex) || !Number.isFinite(currentGameIndex)) return false;
  return currentGameIndex - lastSeenGameIndex < blockGames;
}

function seenRecord(history, id) {
  if (!history || typeof history !== 'object') return null;
  const record = history[id];
  if (!record || typeof record !== 'object') return null;
  const gameIndex = Number(record.gameIndex);
  if (!Number.isFinite(gameIndex)) return null;
  return { gameIndex, seenAt: Number(record.seenAt) || 0 };
}

function oldestItem(pool, history) {
  let best = pool[0];
  let bestRecord = seenRecord(history, best?.id) || { gameIndex: Number.POSITIVE_INFINITY, seenAt: Number.POSITIVE_INFINITY };
  for (const item of pool) {
    const record = seenRecord(history, item.id) || { gameIndex: Number.POSITIVE_INFINITY, seenAt: Number.POSITIVE_INFINITY };
    if (
      record.gameIndex < bestRecord.gameIndex
      || (record.gameIndex === bestRecord.gameIndex && record.seenAt < bestRecord.seenAt)
      || (record.gameIndex === bestRecord.gameIndex && record.seenAt === bestRecord.seenAt && String(item.id) < String(best.id))
    ) {
      best = item;
      bestRecord = record;
    }
  }
  return best;
}

export function pickPrompt({
  pool,
  history = {},
  currentGameIndex,
  rng = Math.random,
  blockGames = BLOCK_GAMES,
  unseenWeight = UNSEEN_WEIGHT,
  seenWeight = SEEN_WEIGHT,
} = {}) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const eligible = pool.filter((item) => {
    const record = seenRecord(history, item?.id);
    if (!record) return true;
    return !isPromptBlocked(record.gameIndex, currentGameIndex, blockGames);
  });
  if (!eligible.length) return oldestItem(pool, history);

  let total = 0;
  const weighted = eligible.map((item) => {
    const weight = seenRecord(history, item.id) ? seenWeight : unseenWeight;
    total += weight;
    return { item, weight };
  });
  const sample = typeof rng === 'function' ? Number(rng()) : 0;
  let ticket = (Number.isFinite(sample) ? Math.min(Math.max(sample, 0), 0.999999999999) : 0) * total;
  for (const entry of weighted) {
    ticket -= entry.weight;
    if (ticket < 0) return entry.item;
  }
  return weighted[weighted.length - 1].item;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompts/promptPicker.test.mjs`

Expected: PASS, including the 10,000-pick ratio test.

- [ ] **Step 5: Commit**

```bash
git add src/prompts/promptPicker.js tests/prompts/promptPicker.test.mjs
git commit -m "feat: add weighted prompt picker with two-game block"
```


---

### Task 3: Device history store

**Files:**
- Create: `src/prompts/promptHistoryStore.js`
- Test: `tests/prompts/promptHistoryStore.test.mjs`

**Interfaces:**
- Consumes: `isValidPromptId` from `src/prompts/promptId.js`, `BLOCK_GAMES` and `isPromptBlocked` from `src/prompts/promptPicker.js`.
- Produces:
  - `HISTORY_STORAGE_KEY = 'imposter-prompt-history-v1'`
  - `HISTORY_LIMIT = 5000`
  - `HISTORY_VERSION = 1`
  - `createPromptHistoryStore({ storage, now, warn } = {}): { load(), beginGame(), recordSeen(promptId), getHistoryMap(), getCurrentGameIndex(), toLobbyPayload() }`
  - `storage` defaults to `window.localStorage` when present, otherwise a memory object. Tests pass a Map-backed fake.
  - `toLobbyPayload()` returns `{ seenPromptIds, blockedPromptIds }`.
  - `load()` returns empty state and calls `warn` if the stored JSON is corrupt or `version !== 1`.
  - `recordSeen(promptId, { now } = {})` accepts an optional timestamp so cap tests can be deterministic. The app calls `recordSeen(id)` with no second argument.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_LIMIT, HISTORY_STORAGE_KEY, createPromptHistoryStore } from '../../src/prompts/promptHistoryStore.js';

function memoryStorage(initial = null) {
  const data = new Map();
  if (initial !== null) data.set(HISTORY_STORAGE_KEY, initial);
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

test('beginGame increments the game index and does not clear history', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  store.beginGame();
  store.recordSeen('sports:00000001');
  store.beginGame();
  assert.equal(store.getCurrentGameIndex(), 2);
  assert.equal(store.getHistoryMap()['sports:00000001'].gameIndex, 1);
});

test('recordSeen ignores invalid IDs', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 1000 });
  store.beginGame();
  store.recordSeen('prompt::sports::0');
  store.recordSeen('');
  store.recordSeen('sports:00000001');
  assert.deepEqual(Object.keys(store.getHistoryMap()), ['sports:00000001']);
});

test('corrupt or old-format storage resets to empty and warns', () => {
  const warnings = [];
  const storeA = createPromptHistoryStore({
    storage: memoryStorage('{not json'),
    warn: (message) => warnings.push(message),
  });
  assert.equal(storeA.getCurrentGameIndex(), 0);
  assert.deepEqual(storeA.getHistoryMap(), {});
  assert.ok(warnings.length >= 1);

  const storeB = createPromptHistoryStore({
    storage: memoryStorage(JSON.stringify({ version: 0, entries: { 'sports:00000001': { gameIndex: 1 } } })),
    warn: (message) => warnings.push(message),
  });
  assert.deepEqual(storeB.getHistoryMap(), {});
});

test('history cap evicts the oldest entries first', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 0 });
  store.beginGame();
  for (let i = 0; i < HISTORY_LIMIT + 25; i += 1) {
    const hex = i.toString(16).padStart(8, '0');
    store.recordSeen(`sports:${hex}`, { now: i + 1 });
  }
  const map = store.getHistoryMap();
  assert.equal(Object.keys(map).length, HISTORY_LIMIT);
  assert.equal(map['sports:00000000'], undefined);
  assert.ok(map['sports:00000019']);
});

test('toLobbyPayload lists seen IDs and oldest-first blocked IDs', () => {
  const store = createPromptHistoryStore({ storage: memoryStorage(), now: () => 0 });
  store.beginGame();
  store.recordSeen('sports:00000001', { now: 10 });
  store.beginGame();
  store.recordSeen('sports:00000002', { now: 20 });
  const payload = store.toLobbyPayload();
  assert.deepEqual(new Set(payload.seenPromptIds), new Set(['sports:00000001', 'sports:00000002']));
  assert.deepEqual(payload.blockedPromptIds, ['sports:00000001', 'sports:00000002']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/promptHistoryStore.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/prompts/promptHistoryStore.js`.

- [ ] **Step 3: Write minimal implementation**

Create `src/prompts/promptHistoryStore.js`:

```js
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
  return { version: HISTORY_VERSION, currentGameIndex: 0, entries: {} };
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompts/promptHistoryStore.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/prompts/promptHistoryStore.js tests/prompts/promptHistoryStore.test.mjs
git commit -m "feat: persist device prompt history with cap and lobby payload"
```

---

### Task 4: Lobby history merge

**Files:**
- Create: `src/prompts/lobbyHistoryMerge.js`
- Test: `tests/prompts/lobbyHistoryMerge.test.mjs`

**Interfaces:**
- Consumes: `isValidPromptId` from `src/prompts/promptId.js`, `BLOCK_GAMES` from `src/prompts/promptPicker.js`.
- Produces:
  - `MAX_HISTORY_IDS = 5000`
  - `sanitizeHistoryPayload(raw): { seenPromptIds: string[], blockedPromptIds: string[] }` — drops malformed IDs silently, caps each list, treats missing or empty input as "seen nothing".
  - `createLobbyHistory(): { seen: Set<string>, blocked: string[] }` (`blocked` is oldest-first, de-duplicated).
  - `ingestPlayerHistory(lobbyHistory, rawPayload)` — unions the sanitized payload into the lobby history. A late joiner only affects subsequent picks, because the caller ingests before the next `pickPrompt`, not into an already built round.
  - `toPickerHistory(lobbyHistory, sessionPromptIds = []): { history, currentGameIndex }` — builds a picker-compatible map. Blocked IDs (plus any IDs already picked in this lobby session) get `gameIndex` equal to `currentGameIndex` so they are blocked. Other seen IDs get `gameIndex` of `0` against `currentGameIndex = BLOCK_GAMES` so they are eligible but weighted as seen. Unseen IDs are absent from the map.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeHistoryPayload,
  createLobbyHistory,
  ingestPlayerHistory,
  toPickerHistory,
} from '../../src/prompts/lobbyHistoryMerge.js';
import { pickPrompt } from '../../src/prompts/promptPicker.js';

test('empty or missing history means seen nothing', () => {
  assert.deepEqual(sanitizeHistoryPayload(null), { seenPromptIds: [], blockedPromptIds: [] });
  assert.deepEqual(sanitizeHistoryPayload({}), { seenPromptIds: [], blockedPromptIds: [] });
});

test('malformed IDs are dropped silently and lists are capped', () => {
  const sanitized = sanitizeHistoryPayload({
    seenPromptIds: ['sports:00000001', 'prompt::sports::0', 'SPORTS:00000001', 12, 'sports:00000002'],
    blockedPromptIds: ['sports:00000001', 'nope', 'sports:00000002'],
  });
  assert.deepEqual(sanitized.seenPromptIds, ['sports:00000001', 'sports:00000002']);
  assert.deepEqual(sanitized.blockedPromptIds, ['sports:00000001', 'sports:00000002']);
});

test('union treats a prompt as unseen only if nobody has seen it', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001', 'sports:00000002'],
    blockedPromptIds: ['sports:00000002'],
  });
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000003'],
    blockedPromptIds: [],
  });
  assert.deepEqual([...lobby.seen].sort(), ['sports:00000001', 'sports:00000002', 'sports:00000003']);
  assert.deepEqual(lobby.blocked, ['sports:00000002']);
});

test('the block applies if any player blocked the prompt, and fallback uses oldest-first order', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001', 'sports:00000002'],
    blockedPromptIds: ['sports:00000001', 'sports:00000002'],
  });
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000002', 'sports:00000003'],
    blockedPromptIds: ['sports:00000003', 'sports:00000002'],
  });
  assert.equal(lobby.blocked[0], 'sports:00000001');
  const pool = ['sports:00000001', 'sports:00000002', 'sports:00000003'].map((id) => ({ id }));
  const { history, currentGameIndex } = toPickerHistory(lobby);
  const picked = pickPrompt({ pool, history, currentGameIndex, rng: () => 0.99 });
  assert.equal(picked.id, 'sports:00000001');
});

test('a late joiner is merged for the next pick only', () => {
  const lobby = createLobbyHistory();
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000001'],
    blockedPromptIds: [],
  });
  const firstView = toPickerHistory(lobby);
  assert.equal(firstView.history['sports:00000002'], undefined);
  ingestPlayerHistory(lobby, {
    seenPromptIds: ['sports:00000002'],
    blockedPromptIds: ['sports:00000002'],
  });
  const nextView = toPickerHistory(lobby);
  assert.ok(nextView.history['sports:00000002']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/lobbyHistoryMerge.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/prompts/lobbyHistoryMerge.js`.

- [ ] **Step 3: Write minimal implementation**

Create `src/prompts/lobbyHistoryMerge.js`:

```js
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
```

This mapping is deliberate: the server has no per-player game index, only ID lists. Blocked IDs (and this-session picks) are given the current index so the shared `pickPrompt` block rule applies. Other seen IDs get `gameIndex: 0` against `currentGameIndex = BLOCK_GAMES`, so they remain eligible with weight 1. Fallback uses the oldest-first `seenAt` assigned from the merged blocked list.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompts/lobbyHistoryMerge.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/prompts/lobbyHistoryMerge.js tests/prompts/lobbyHistoryMerge.test.mjs
git commit -m "feat: merge lobby prompt histories from ID-only payloads"
```


---

### Task 5: Node-safe default Hot Seat pool

**Files:**
- Create: `src/data/buildDefaultHotSeatCategories.js`
- Test: `tests/prompts/buildDefaultHotSeatCategories.test.mjs`
- Modify: `src/data/packs/categoryPromptPacks.js` (add `.js` extensions to all 34 pack imports)
- Modify: `src/data/categories.js` (use the shared builder for `DEFAULT_CATEGORIES`)

**Interfaces:**
- Consumes: `CATEGORY_PROMPT_PACKS` from `src/data/packs/categoryPromptPacks.js`, `CATEGORY_GUESSABLE_ENTITY_POOLS` and `buildExpandedEntityPrompts` from `src/data/guessableEntityPools.js`.
- Produces: `BULK_PROMPTS_PER_CATEGORY = 50`, `buildDefaultHotSeatCategories(): Array<{ id, name, emoji, prompts }>`. The result must follow the same expansion rules as today's `DEFAULT_CATEGORIES` in `src/data/categories.js` lines 69-109 (copy the `isShortEntityPromptText` helper and the rewrite loop exactly).

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_PROMPT_PACKS } from '../../src/data/packs/categoryPromptPacks.js';
import { buildDefaultHotSeatCategories, BULK_PROMPTS_PER_CATEGORY } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId, isValidPromptId } from '../../src/prompts/promptId.js';

test('Node can import the pack barrel once imports have .js extensions', () => {
  assert.equal(CATEGORY_PROMPT_PACKS.length, 50);
  assert.equal(CATEGORY_PROMPT_PACKS[0].id, 'sports');
});

test('the shared builder returns 50 categories with expanded prompts and adult flags', () => {
  const categories = buildDefaultHotSeatCategories();
  assert.equal(categories.length, 50);
  assert.equal(BULK_PROMPTS_PER_CATEGORY, 50);
  const sports = categories.find((category) => category.id === 'sports');
  assert.ok(sports.prompts.length >= 50);
  assert.ok(sports.prompts.some((prompt) => prompt.adultOnly === true));
  assert.ok(sports.prompts.some((prompt) => !prompt.adultOnly));
  const ids = sports.prompts.map((prompt) => makePromptId(sports.id, prompt));
  assert.ok(ids.every(isValidPromptId));
  assert.equal(new Set(ids).size, ids.length, 'stable IDs must be unique within a category');
});

test('IDs stay stable if a category array is copied and reversed', () => {
  const categories = buildDefaultHotSeatCategories();
  const sports = categories.find((category) => category.id === 'sports');
  const forward = sports.prompts.map((prompt) => makePromptId('sports', prompt));
  const reversed = [...sports.prompts].reverse().map((prompt) => makePromptId('sports', prompt));
  assert.deepEqual([...forward].sort(), [...reversed].sort());
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/buildDefaultHotSeatCategories.test.mjs`

Expected: FAIL. First likely error is `ERR_MODULE_NOT_FOUND` for `./sports/promptRoundData` (extensionless) and/or the missing builder module.

- [ ] **Step 3: Write minimal implementation**

In `src/data/packs/categoryPromptPacks.js`, change only the 34 import specifiers to include `.js`. The first lines after the edit should look like this (apply the same suffix to every remaining pack import; do not change the inline pack objects or the `CATEGORY_PROMPT_PACKS` array):

```js
import { SportsPromptRoundData } from './sports/promptRoundData.js';
import { FoodPromptRoundData } from './food/promptRoundData.js';
import { MoviesPromptRoundData } from './movies/promptRoundData.js';
import { MusicPromptRoundData } from './music/promptRoundData.js';
import { PlacesPromptRoundData } from './places/promptRoundData.js';
import { GamesPromptRoundData } from './games/promptRoundData.js';
import { AnimalsPromptRoundData } from './animals/promptRoundData.js';
import { WeirdPromptRoundData } from './weird/promptRoundData.js';
import { JobsPromptRoundData } from './jobs/promptRoundData.js';
import { CelebritiesPromptRoundData } from './celebrities/promptRoundData.js';
import { TechPromptRoundData } from './tech/promptRoundData.js';
import { TvPromptRoundData } from './tv/promptRoundData.js';
import { HobbiesPromptRoundData } from './hobbies/promptRoundData.js';
import { BrandsPromptRoundData } from './brands/promptRoundData.js';
import { SciencePromptRoundData } from './science/promptRoundData.js';
import { PartyPromptRoundData } from './party/promptRoundData.js';
import { AnimePromptRoundData } from './anime/promptRoundData.js';
import { CartoonsPromptRoundData } from './cartoons/promptRoundData.js';
import { ComicBooksMangaPromptRoundData } from './comic-books-manga/promptRoundData.js';
import { HistoricalFiguresPromptRoundData } from './historical-figures/promptRoundData.js';
import { ArtPromptRoundData } from './art/promptRoundData.js';
import { BooksPromptRoundData } from './books/promptRoundData.js';
import { NerdCulturePromptRoundData } from './nerd-culture/promptRoundData.js';
import { ToysPromptRoundData } from './toys/promptRoundData.js';
import { WrestlingPromptRoundData } from './wrestling/promptRoundData.js';
import { UfcPromptRoundData } from './ufc/promptRoundData.js';
import { MotorsportPromptRoundData } from './motorsport/promptRoundData.js';
import { TheatrePromptRoundData } from './theatre/promptRoundData.js';
import { MusicalsPromptRoundData } from './musicals/promptRoundData.js';
import { EurovisionPromptRoundData } from './eurovision/promptRoundData.js';
import { GirlBandsVsBoyBandsPromptRoundData } from './girl-bands-vs-boy-bands/promptRoundData.js';
import { ComedyPromptRoundData } from './comedy/promptRoundData.js';
import { GameShowsPromptRoundData } from './game-shows/promptRoundData.js';
import { HorrorPromptRoundData } from './horror/promptRoundData.js';
```

Create `src/data/buildDefaultHotSeatCategories.js` by moving the exact expansion from `src/data/categories.js`:

```js
import { CATEGORY_PROMPT_PACKS } from './packs/categoryPromptPacks.js';
import { buildExpandedEntityPrompts, CATEGORY_GUESSABLE_ENTITY_POOLS } from './guessableEntityPools.js';

export const BULK_PROMPTS_PER_CATEGORY = 50;

function isShortEntityPromptText(value) {
  if (typeof value !== 'string') return false;
  const normalized = value.trim();
  if (!normalized) return false;
  if (/[.!?]/.test(normalized)) return false;
  const words = normalized.split(/\s+/).filter(Boolean);
  return words.length >= 1 && words.length <= 6;
}

export function buildDefaultHotSeatCategories() {
  const categories = CATEGORY_PROMPT_PACKS.map((categoryPack) => ({
    ...categoryPack,
    prompts: (categoryPack.prompts || []).map((prompt) => ({ ...prompt })),
  }));
  for (const category of categories) {
    const hasDedicatedPool = Boolean(CATEGORY_GUESSABLE_ENTITY_POOLS[category.id]);
    const baseEntityPrompts = hasDedicatedPool
      ? (category.prompts || []).filter((prompt) => (
        !prompt?.adultOnly
        && isShortEntityPromptText(prompt?.main)
        && isShortEntityPromptText(prompt?.imposter)
      ))
      : [];
    category.prompts = [
      ...baseEntityPrompts,
      ...buildExpandedEntityPrompts(category.id, category.name, BULK_PROMPTS_PER_CATEGORY),
    ];
  }
  return categories;
}
```

In `src/data/categories.js`, replace the `DEFAULT_CATEGORIES` mapping and the rewrite loop (lines 69-109) with:

```js
import { buildDefaultHotSeatCategories } from './buildDefaultHotSeatCategories.js';

export const DEFAULT_CATEGORIES = buildDefaultHotSeatCategories();
```

Remove the now-unused `CATEGORY_PROMPT_PACKS` import and the inlined `BULK_PROMPTS_PER_CATEGORY` / `isShortEntityPromptText` copies if nothing else in that file uses them. Keep all special-round exports as they are.

Do not add `.js` extensions throughout `categories.js`; the lobby server must not import that file (it still pulls picture DLC manifests and special-round pools through extensionless paths).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompts/buildDefaultHotSeatCategories.test.mjs`

Expected: PASS. Then run `npm test` and confirm the existing server tests still pass after the `categories.js` refactor.

- [ ] **Step 5: Commit**

```bash
git add src/data/packs/categoryPromptPacks.js src/data/buildDefaultHotSeatCategories.js src/data/categories.js tests/prompts/buildDefaultHotSeatCategories.test.mjs
git commit -m "feat: extract a Node-safe default Hot Seat prompt pool"
```

---

### Task 6: 200-game simulation

**Files:**
- Create: `tests/prompts/promptPicker.simulation.test.mjs`

**Interfaces:**
- Consumes: `buildDefaultHotSeatCategories`, `makePromptId`, `createPromptHistoryStore`, `pickPrompt`.
- Produces: a simulation test that plays 200 games times 8 rounds on the real adult-filtered Hot Seat pool with a seeded RNG, asserts that no pick falls inside the block window, and prints pool coverage.

- [ ] **Step 1: Write the simulation test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId } from '../../src/prompts/promptId.js';
import { BLOCK_GAMES, isPromptBlocked, pickPrompt } from '../../src/prompts/promptPicker.js';
import { createPromptHistoryStore } from '../../src/prompts/promptHistoryStore.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('200 simulated games never repeat inside the block window and report coverage', () => {
  const pool = buildDefaultHotSeatCategories()
    .flatMap((category) => (category.prompts || [])
      .filter((prompt) => !prompt.adultOnly)
      .map((prompt) => ({ id: makePromptId(category.id, prompt), prompt, categoryId: category.id })));
  assert.ok(pool.length > 20, 'simulation must run on the real pack pool, not the legacy 20');

  const storage = {
    data: new Map(),
    getItem(key) { return this.data.get(key) ?? null; },
    setItem(key, value) { this.data.set(key, String(value)); },
    removeItem(key) { this.data.delete(key); },
  };
  const historyStore = createPromptHistoryStore({ storage, now: () => 1 });
  const rng = mulberry32(20261127);
  const usedIds = new Set();
  const games = 200;
  const roundsPerGame = 8;
  let repeatsInWindow = 0;

  for (let game = 0; game < games; game += 1) {
    historyStore.beginGame();
    const currentGameIndex = historyStore.getCurrentGameIndex();
    const seenThisGame = new Set();
    for (let round = 0; round < roundsPerGame; round += 1) {
      const picked = pickPrompt({
        pool,
        history: historyStore.getHistoryMap(),
        currentGameIndex,
        rng,
      });
      assert.ok(picked, 'picker must always return a prompt for a non-empty pool');
      const record = historyStore.getHistoryMap()[picked.id];
      if (record && isPromptBlocked(record.gameIndex, currentGameIndex, BLOCK_GAMES)) {
        repeatsInWindow += 1;
      }
      if (seenThisGame.has(picked.id)) repeatsInWindow += 1;
      historyStore.recordSeen(picked.id, { now: game * roundsPerGame + round + 1 });
      seenThisGame.add(picked.id);
      usedIds.add(picked.id);
    }
  }

  const coverage = usedIds.size / pool.length;
  console.log(`simulation coverage: ${usedIds.size}/${pool.length} (${(coverage * 100).toFixed(1)}%)`);
  assert.equal(repeatsInWindow, 0);
  assert.ok(usedIds.size > 20, 'coverage must extend beyond the legacy 20-prompt set');
});
```

- [ ] **Step 2: Run the simulation**

Run: `node --test tests/prompts/promptPicker.simulation.test.mjs`

Expected: PASS, with a coverage line printed. If it fails because of a block-window bug, fix the picker or history store; do not weaken the assertion.

- [ ] **Step 3: Commit**

```bash
git add tests/prompts/promptPicker.simulation.test.mjs
git commit -m "test: simulate 200 games for block-window and coverage"
```

---

### Task 7: Local play integration

**Files:**
- Create: `src/prompts/selectPromptFromOptions.js`
- Test: `tests/prompts/selectPromptFromOptions.test.mjs`
- Modify: `src/App.jsx` around `buildLocalRound` (lines 961-1084), `startGame` (line 9033), and `chooseCategory` (lines 9064-9078)

**Interfaces:**
- Consumes: `makePromptId`, `pickPrompt`.
- Produces: `selectPromptFromOptions(promptOptions, { packId, history, currentGameIndex, rng }): { key, id, prompt } | null` where `promptOptions` is the existing `{ prompt, key }[]` already built and age-filtered by `buildLocalRound`.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPromptFromOptions } from '../../src/prompts/selectPromptFromOptions.js';
import { makePromptId } from '../../src/prompts/promptId.js';

test('selectPromptFromOptions returns null for an empty list', () => {
  assert.equal(selectPromptFromOptions([], { packId: 'sports', history: {}, currentGameIndex: 1 }), null);
});

test('selectPromptFromOptions uses a stable id and avoids a blocked prompt', () => {
  const options = [
    { key: 'prompt::sports::0', prompt: { hint: 'A', main: 'Basketball', imposter: 'Baseball' } },
    { key: 'prompt::sports::1', prompt: { hint: 'B', main: 'Tennis', imposter: 'Badminton' } },
  ];
  const blockedId = makePromptId('sports', options[0].prompt);
  const expectedId = makePromptId('sports', options[1].prompt);
  const selected = selectPromptFromOptions(options, {
    packId: 'sports',
    history: { [blockedId]: { gameIndex: 4, seenAt: 1 } },
    currentGameIndex: 5,
    rng: () => 0,
  });
  assert.equal(selected.id, expectedId);
  assert.equal(selected.key, expectedId);
  assert.equal(selected.prompt.main, 'Tennis');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompts/selectPromptFromOptions.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Write the helper, then wire it into `src/App.jsx`**

Create `src/prompts/selectPromptFromOptions.js`:

```js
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
```

In `src/App.jsx`:

1. Add these imports (paths relative to `src/App.jsx`):

```js
import { createPromptHistoryStore } from "./prompts/promptHistoryStore";
import { selectPromptFromOptions } from "./prompts/selectPromptFromOptions";
```

Vite already resolves extensionless `src/` imports; do not change that style for App.jsx-only imports.

2. After the existing `getStored` / `setStored` helpers (around line 646), create one module-level store so history is shared across renders without putting 5,000 IDs into React state:

```js
const devicePromptHistory = createPromptHistoryStore();
```

3. Change `buildLocalRound` to take the history map and current game index instead of `recentPromptKeys`. Replace the function signature's `recentPromptKeys = []` parameter with `promptHistory = {}` and `currentGameIndex = 1`. Delete today's last-4 filter block:

```js
  const filteredOptions = ageFilteredOptions.filter(
    (item) => !recentPromptKeys.includes(item.key),
  );
  const selected = pickRandom(
    filteredOptions.length ? filteredOptions : ageFilteredOptions,
  );
```

and replace it with:

```js
  const selected = selectPromptFromOptions(ageFilteredOptions, {
    packId: effectiveCategory.id,
    history: promptHistory,
    currentGameIndex,
  });
  if (!selected?.prompt) return null;
```

`promptKey: selected.key` in the returned round object then stores the stable ID. Keep the existing `BANNED_WORD_BANK[selected.key] || []` lookup; fillers still fill any miss.

For special rounds (`nameblame`, `noise`, `grill`, and so on) `effectiveCategory.id` may be `"global"`. That is an acceptable pack id and stays stable.

4. In `startGame` (around line 9033), delete `setRecentPromptKeys([])`. Call `devicePromptHistory.beginGame()` instead. Leave score and round resets as they are.

5. In `chooseCategory` (around line 9064), pass history into `buildLocalRound` in place of `recentPromptKeys.slice(-4)`:

```js
    const built = buildLocalRound(
      players,
      category,
      roundNumber,
      liarCount,
      devicePromptHistory.getHistoryMap(),
      selectedTypeForRound,
      grillSettings,
      adultMode,
      {
        enabledPacks: enabledPicturePacks,
        weights: picturePackWeights,
        enabledReleaseChannels: enabledPictureReleaseChannels,
        releaseChannelsByPackId: picturePackReleaseChannelsById,
      },
      devicePromptHistory.getCurrentGameIndex(),
    );
```

Add the new last argument in the `buildLocalRound` signature after `picturePackConfig`. If you prefer not to grow the positional argument list, pass a final options object; then update this single call site only (`buildLocalRound` is defined and called in `src/App.jsx`).

6. Replace `setRecentPromptKeys((cur) => [...cur, built.promptKey])` with `devicePromptHistory.recordSeen(built.promptKey)`.

7. Remove the `recentPromptKeys` state (today line 7743) once no remaining references exist. Do not leave a dummy setter.

Special-round and picture options still flow through `ageFilteredOptions`, so they get the same never-repeat behaviour locally. That is intended.

- [ ] **Step 4: Run tests**

Run: `node --test tests/prompts/selectPromptFromOptions.test.mjs && npm test`

Expected: PASS. Manually sanity-check `src/App.jsx` for leftover `recentPromptKeys` references (`rg recentPromptKeys src/App.jsx` should print nothing).

- [ ] **Step 5: Commit**

```bash
git add src/prompts/selectPromptFromOptions.js tests/prompts/selectPromptFromOptions.test.mjs src/App.jsx
git commit -m "feat: use persistent picker for local prompt selection"
```


---

### Task 8: Lobby store and server use the shared picker

**Files:**
- Test: `tests/server/lobbyStore.prompts.test.mjs`
- Modify: `server/storage/lobbyStore.js`
- Modify: `server/lobbyServer.js` (create and join handlers)

**Interfaces:**
- Consumes: `buildDefaultHotSeatCategories`, `makePromptId`, `pickPrompt`, `createLobbyHistory`, `ingestPlayerHistory`, `toPickerHistory`.
- Produces: `createLobby` and `upsertPlayer` accept an optional history payload; `startLobby` / `createNextRound` pick from the real adult-filtered pool using the merged lobby history; `MAX_RECENT_PROMPT_KEYS`, `SERVER_PROMPT_CATEGORIES`, and `SERVER_BANNED_WORD_BANK` are removed.

- [ ] **Step 1: Write the failing tests**

Create `tests/server/lobbyStore.prompts.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot } from '../../server/storage/lobbyStore.js';
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId, isValidPromptId } from '../../src/prompts/promptId.js';

const HOUR_MS = 1000 * 60 * 60;
const PROMPT_ID_PATTERN = /^[a-z0-9-]+:[0-9a-f]{8}$/;

function makeStore() {
  return createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS });
}

function poolIds(adultMode = false) {
  const ids = new Set();
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (!adultMode && prompt.adultOnly) continue;
      ids.add(makePromptId(category.id, prompt));
    }
  }
  return ids;
}

function firstSportsId() {
  const sports = buildDefaultHotSeatCategories().find((category) => category.id === 'sports');
  const first = sports.prompts.find((prompt) => !prompt.adultOnly);
  return makePromptId('sports', first);
}

async function readyAll(store, code, members) {
  for (const member of members) {
    const result = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(result.error, undefined, result.error);
    member.sessionToken = result.sessionToken;
  }
}

async function makeReadyLobby(store, { hostHistory, joinerHistory, adultMode } = {}) {
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
    settings: { adultMode: Boolean(adultMode) },
    seenPromptIds: hostHistory?.seenPromptIds,
    blockedPromptIds: hostHistory?.blockedPromptIds,
  });
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
  ];
  const joined = await store.upsertPlayer(
    created.lobby.code,
    { name: 'Player 2', clientId: 'client-2' },
    '',
    { seenPromptIds: joinerHistory?.seenPromptIds, blockedPromptIds: joinerHistory?.blockedPromptIds },
  );
  members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: 'client-2' });
  const third = await store.upsertPlayer(created.lobby.code, { name: 'Player 3', clientId: 'client-3' });
  members.push({ player: third.player, sessionToken: third.sessionToken, clientId: 'client-3' });
  await readyAll(store, created.lobby.code, members);
  const started = await store.startLobby(created.lobby.code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  members[0].sessionToken = started.sessionToken;
  return { code: created.lobby.code, members, started };
}

test('online rounds use stable IDs from the real pack pool, not prompt::category::index', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store);
  const round = started.lobby.activeRound;
  assert.match(round.promptKey, PROMPT_ID_PATTERN);
  assert.equal(isValidPromptId(round.promptKey), true);
  assert.ok(poolIds().has(round.promptKey), 'prompt must exist in the shared Hot Seat pool');
  assert.equal(round.roundTypeId, 'prompt');
});

test('a prompt blocked by any player is not picked while another remains', async () => {
  const blockedId = firstSportsId();
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: [blockedId], blockedPromptIds: [blockedId] },
  });
  assert.notEqual(started.lobby.activeRound.promptKey, blockedId);
});

test('empty history is accepted and malformed IDs are dropped', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: ['prompt::sports::0', 'SPORTS:ffff'], blockedPromptIds: [null] },
  });
  assert.equal(isValidPromptId(started.lobby.activeRound.promptKey), true);
});

test('late joiner history in the waiting room is merged before start', async () => {
  const blockedId = firstSportsId();
  const store = makeStore();
  const created = await store.createLobby({
    hostName: 'Hosty',
    hostPlayer: { name: 'Hosty', clientId: 'client-host' },
  });
  const second = await store.upsertPlayer(created.lobby.code, { name: 'Player 2', clientId: 'client-2' });
  const late = await store.upsertPlayer(
    created.lobby.code,
    { name: 'Player 3', clientId: 'client-3' },
    '',
    { seenPromptIds: [blockedId], blockedPromptIds: [blockedId] },
  );
  const members = [
    { player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' },
    { player: second.player, sessionToken: second.sessionToken, clientId: 'client-2' },
    { player: late.player, sessionToken: late.sessionToken, clientId: 'client-3' },
  ];
  await readyAll(store, created.lobby.code, members);
  const started = await store.startLobby(created.lobby.code, 'client-host', members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  assert.notEqual(started.lobby.activeRound.promptKey, blockedId);
});

test('adult prompts are excluded when adultMode is off', async () => {
  const adultIds = [];
  for (const category of buildDefaultHotSeatCategories()) {
    for (const prompt of category.prompts || []) {
      if (prompt.adultOnly) adultIds.push(makePromptId(category.id, prompt));
    }
  }
  const store = makeStore();
  const { started } = await makeReadyLobby(store, { adultMode: false });
  assert.equal(adultIds.includes(started.lobby.activeRound.promptKey), false);
});

test('public snapshots still hide liar prompts and do not include history lists', async () => {
  const store = makeStore();
  const { started } = await makeReadyLobby(store);
  const snapshot = toClientSnapshot(started.lobby);
  assert.equal(snapshot.activeRound.imposterPrompt, undefined);
  assert.equal(snapshot.activeRound.commonPrompt, undefined);
  assert.equal(snapshot.seenPromptIds, undefined);
  assert.ok(isValidPromptId(snapshot.activeRound.promptKey));
});
```

Mid-game joins remain rejected with `already-started`; do not change that. A "late joiner" in this sub-project is someone who joins the waiting room after others have already sent history.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/server/lobbyStore.prompts.test.mjs`

Expected: FAIL because `createLobby` / `upsertPlayer` do not accept history, and `promptKey` is still `prompt::sports::0` (or similar).

- [ ] **Step 3: Write minimal implementation**

In `server/storage/lobbyStore.js`:

1. Remove `MAX_RECENT_PROMPT_KEYS`, `SERVER_PROMPT_CATEGORIES`, `SERVER_BANNED_WORD_BANK`, and the unused pieces that only served those prompts. Keep `sanitizeServerBannedWords` and `SERVER_BANNED_WORD_FILLERS`.

2. Add imports at the top (Node needs the `.js` extensions):

```js
import { buildDefaultHotSeatCategories } from '../../src/data/buildDefaultHotSeatCategories.js';
import { makePromptId } from '../../src/prompts/promptId.js';
import { pickPrompt } from '../../src/prompts/promptPicker.js';
import {
  createLobbyHistory,
  ingestPlayerHistory,
  toPickerHistory,
} from '../../src/prompts/lobbyHistoryMerge.js';
```

3. Load the pool once at module scope:

```js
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
```

4. In `hydrateLobby`, replace `recentPromptKeys` with in-memory lobby history reconstructed from the persisted object:

```js
    promptHistory: (() => {
      const history = createLobbyHistory();
      const raw = rawLobby.promptHistory;
      if (raw && typeof raw === 'object') {
        ingestPlayerHistory(history, {
          seenPromptIds: Array.isArray(raw.seenPromptIds) ? raw.seenPromptIds : [...(raw.seen || [])],
          blockedPromptIds: Array.isArray(raw.blockedPromptIds) ? raw.blockedPromptIds : [...(raw.blocked || [])],
        });
      }
      return history;
    })(),
    sessionPromptIds: Array.isArray(rawLobby.sessionPromptIds)
      ? rawLobby.sessionPromptIds.filter((value) => typeof value === 'string')
      : [],
```

Do not keep `recentPromptKeys`. This reconstruction is only for the current lobby process (and Redis JSON while the lobby lives). It is not a long-lived player history store.

5. Extend `createLobby({ hostPlayer, hostName, maxPlayers, settings, seenPromptIds, blockedPromptIds } = {})`. Initialise `promptHistory: createLobbyHistory()`, `sessionPromptIds: []`, then ingest the optional host payload with `ingestPlayerHistory`.

6. Extend `upsertPlayer(code, playerInput, providedSessionToken = '', historyPayload = {})` so that both new joins and valid seat reclaims ingest `historyPayload`. Do not trust history attached to `playerInput` (that object is player identity).

7. Replace `buildAuthoritativeRound(players, roundNumber, recentPromptKeys)` with a version that receives the lobby:

```js
function buildAuthoritativeRound(lobby, roundNumber = 1) {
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
    grillData: {
      questionsPerPlayer: 0,
      micEnabled: false,
      ttsEnabled: false,
      transcript: [],
      askedCounts: {},
    },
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
```

8. In `startLobby` and `createNextRound`, replace the `recentPromptKeys` update with:

```js
      const firstRound = buildAuthoritativeRound(lobby, 1);
      if (!firstRound) return { error: 'round-generation-failed' };
      lobby.activeRound = firstRound;
      lobby.roundCounter = 1;
      lobby.sessionPromptIds = [...(lobby.sessionPromptIds || []), firstRound.promptKey].filter(Boolean);
      ingestPlayerHistory(lobby.promptHistory, {
        seenPromptIds: [firstRound.promptKey],
        blockedPromptIds: [firstRound.promptKey],
      });
```

Use the same pattern for `nextRound` so later rounds in the same lobby cannot repeat the ID.

9. Add `promptKey: round.promptKey` to `toPrivateRoundForPlayer` so a client can record the ID from the private view as well as from the public snapshot. Do not add the history sets to `toClientSnapshot`.

When Redis persists a lobby, `promptHistory` contains a `Set`. JSON.stringify will drop the Set unless you convert it in `writeLobbyRaw` or keep a plain-array form on the lobby object. Store a serialisable shape on the lobby (`promptHistory: { seenPromptIds, blockedPromptIds }`) and wrap it with `createLobbyHistory()` only inside the pick path, **or** convert in a helper used by both memory and Redis writes:

```js
function serializePromptHistory(history) {
  return {
    seenPromptIds: [...(history?.seen || [])],
    blockedPromptIds: [...(history?.blocked || [])],
  };
}
```

Call that before every `writeLobbyRaw`. Rehydrate with the `hydrateLobby` snippet above. Cover this with the existing in-memory tests; a Redis round-trip is optional and not required for this task.

In `server/lobbyServer.js`, pass the lists through on create and join only. In the existing `POST /api/lobbies` handler, add `seenPromptIds: req.body?.seenPromptIds, blockedPromptIds: req.body?.blockedPromptIds` to the `createLobby` call. In `POST /api/lobbies/:code/join`, call:

```js
  const joined = await store.upsertPlayer(code, incoming, sessionToken, {
    seenPromptIds: req.body?.seenPromptIds,
    blockedPromptIds: req.body?.blockedPromptIds,
  });
```

Do not log the ID lists.

- [ ] **Step 4: Run tests**

Run: `node --test tests/server/lobbyStore.prompts.test.mjs tests/server/lobbyStore.test.mjs`

Expected: PASS for both the new file and the existing lobby tests.

- [ ] **Step 5: Commit**

```bash
git add server/storage/lobbyStore.js server/lobbyServer.js tests/server/lobbyStore.prompts.test.mjs
git commit -m "feat: pick online Hot Seat prompts from the shared pool and lobby history"
```

---

### Task 9: Clients send history on create and join, and record online prompts

**Files:**
- Modify: `src/online/lobbyTransport.js`
- Modify: `src/App.jsx` (`createOnlineLobby` around line 9229, `joinOnlineLobby` around line 9417, `syncOnlineRoundFromSnapshot` around line 8760)

There is no transport test harness today. Verify this task with the store tests from Tasks 8 and 10 plus a check that `toLobbyPayload()` tests still pass. The wiring below is still mandatory.

- [ ] **Step 1: Update `createLobbyOnServer` and `joinLobbyOnServer`**

In `src/online/lobbyTransport.js`, extend the two functions as follows (keep the existing return shape):

```js
export async function createLobbyOnServer({
  hostName,
  hostPlayer,
  maxPlayers,
  settings,
  seenPromptIds = [],
  blockedPromptIds = [],
} = {}) {
  const payload = await requestJson('/lobbies', {
    method: 'POST',
    body: { hostName, hostPlayer, maxPlayers, settings, seenPromptIds, blockedPromptIds },
  });
  return {
    lobby: payload?.lobby || null,
    player: payload?.player || null,
    sessionToken: payload?.sessionToken || '',
  };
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
```

- [ ] **Step 2: Send the device payload from `src/App.jsx`**

In `createOnlineLobby`, change the `createLobbyOnServer` call to include:

```js
      const promptHistoryPayload = devicePromptHistory.toLobbyPayload();
      const result = await createLobbyOnServer({
        hostName: host,
        hostPlayer,
        maxPlayers: onlineLobbyMaxPlayers,
        settings: {
          themeName: canonicalThemeName,
          mode: "classic",
          winCondition,
          pointsToWin,
          roundsPerPlayer,
          adultMode,
          grillSettings,
          allowFriendsJoinLobby: Boolean(allowFriendsJoinLobby),
          inviteUsernames: selectedFriendInviteUsernames,
        },
        seenPromptIds: promptHistoryPayload.seenPromptIds,
        blockedPromptIds: promptHistoryPayload.blockedPromptIds,
      });
```

In `joinOnlineLobby`, change the `joinLobbyOnServer` call to:

```js
      const promptHistoryPayload = devicePromptHistory.toLobbyPayload();
      const result = await joinLobbyOnServer(normalizedCode, joiner, {
        sessionToken: reclaimSessionToken,
        seenPromptIds: promptHistoryPayload.seenPromptIds,
        blockedPromptIds: promptHistoryPayload.blockedPromptIds,
      });
```

- [ ] **Step 3: Record the played prompt on every device**

At the start of a local game, `startGame` already calls `beginGame()`. For online, call `devicePromptHistory.beginGame()` once when the local client first sees a lobby snapshot with `status === 'started'` and a new `startedRevision` (the existing `onlineStartedRevisionHandledRef` path is the right place). Do not increment again for later rounds in that same lobby.

In `syncOnlineRoundFromSnapshot`, after `setRound(serverRound)`, if `serverRound.promptKey` is a string, call `devicePromptHistory.recordSeen(serverRound.promptKey)`. Recording the same ID twice in one game is harmless (`recordSeen` overwrites the same entry).

- [ ] **Step 4: Run the unit tests already added**

Run: `npm test`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/online/lobbyTransport.js src/App.jsx
git commit -m "feat: send device prompt history on lobby create and join"
```

---

### Task 10: Two-client integration and final verification

**Files:**
- Test: add the case below to `tests/server/lobbyStore.prompts.test.mjs`

**Interfaces:**
- Consumes: the store API after Tasks 8 and 9.
- Produces: evidence that two clients joining one lobby receive a pack-pool prompt, not a legacy `prompt::` key, and that `npm test` is green.

- [ ] **Step 1: Add the two-client test**

```js
test('two clients join a lobby and receive a pack prompt rather than a legacy key', async () => {
  const store = makeStore();
  const { started, members } = await makeReadyLobby(store, {
    hostHistory: { seenPromptIds: [], blockedPromptIds: [] },
    joinerHistory: { seenPromptIds: [], blockedPromptIds: [] },
  });
  const snapshot = toClientSnapshot(started.lobby);
  assert.ok(started.lobby.players.length >= 3);
  assert.match(snapshot.activeRound.promptKey, /^[a-z0-9-]+:[0-9a-f]{8}$/);
  assert.doesNotMatch(snapshot.activeRound.promptKey, /^prompt::/);
  assert.ok(poolIds().has(snapshot.activeRound.promptKey));
  const hostView = await store.getPrivateRound(
    started.lobby.code,
    members[0].player.id,
    members[0].sessionToken,
  );
  assert.equal(hostView.error, undefined, hostView.error);
  assert.ok(hostView.round.prompt);
  assert.equal(isValidPromptId(hostView.round.promptKey || snapshot.activeRound.promptKey), true);
});
```

Confirm the private-round method name against `tests/server/lobbyStore.test.mjs` (`private round view requires the matching session token`) and use that same method if it is not literally `getPrivateRound`.

- [ ] **Step 2: Run the full suite**

Run: `npm test`

Expected: all tests PASS, including `tests/prompts/promptPicker.simulation.test.mjs` and both lobby store files. Capture the simulation coverage line for the PR.

- [ ] **Step 3: Final repo checks**

```bash
rg "SERVER_PROMPT_CATEGORIES|MAX_RECENT_PROMPT_KEYS|recentPromptKeys" server/storage/lobbyStore.js src/App.jsx
```

Expected: no remaining matches in those two files.

- [ ] **Step 4: Commit if the two-client test was added as a separate change**

```bash
git add tests/server/lobbyStore.prompts.test.mjs
git commit -m "test: assert two lobby clients receive pack-pool prompts"
```

- [ ] **Step 5: Open a pull request, but do not merge or push to main**

Push the feature branch only after Jubba approves the push. The PR description must include: the simulation coverage figure, `npm test` output, and a short note that online is still Hot Seat only.

---

## Spec coverage (self-review)

| Spec requirement | Task |
|---|---|
| Shared framework-free picker module | Tasks 2, 5, 7, 8 |
| Stable pack + text-hash IDs | Task 1 |
| Block last 2 games | Tasks 2, 3, 6 |
| Unseen weight 3, seen weight 1 | Task 2 |
| Fallback to oldest when all blocked | Tasks 2, 4 |
| Never return nothing / never throw | Task 2 |
| Device history, versioned key, cap 5,000, evict oldest | Task 3 |
| Old-format ignored, corrupt storage resets | Task 3 |
| Replace `recentPromptKeys` in `src/App.jsx` | Task 7 |
| Record a prompt when its round is played | Tasks 7, 9 |
| History persists across games on a device | Tasks 3, 7 |
| Client sends IDs only on create/join | Tasks 3, 4, 9 |
| Lobby union, block if any player blocked it, late joiner on next pick | Tasks 4, 8 |
| Same pack pool online, including browser joiners | Tasks 5, 8, 10 |
| Remove 20 hardcoded prompts and `MAX_RECENT_PROMPT_KEYS` | Task 8 |
| Validate payload size and ID format, drop malformed IDs | Tasks 4, 8 |
| Empty pool matches today's behaviour | Tasks 2, 7 |
| Unknown IDs ignored | Tasks 2, 3, 4 |
| Unit tests, 200-game simulation, two-client integration | Tasks 1-6, 10 |
| Feature branch + PR, no merge without approval | Global constraints, Task 10 |
| Server import of ESM packs without a build step | Task 5 (confirmed: add `.js` extensions, no build step) |
| Sub-project 2 (all rounds online) and account-wide history | Out of scope, not planned |

## Execution handoff

After Jubba approves this plan, implement it in a Cursor cloud agent on `cursor/never-repeat-prompts` using Superpowers (test-driven-development, then subagent-driven-development or executing-plans). Return `npm test` output and the 200-game simulation coverage as evidence. Do not push, merge, or deploy until Jubba explicitly approves that step.
