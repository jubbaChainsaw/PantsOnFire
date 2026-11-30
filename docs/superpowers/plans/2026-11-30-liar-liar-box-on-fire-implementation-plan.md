# Liar Liar, Box on Fire Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved "Liar Liar, Box on Fire" round (id `boxonfire`): every player privately opens a mystery box showing a seeded, layered mashup picture, liars open an empty box and invent theirs, the room declares, questions and votes once for the liar. It works in pass-the-phone, the online lobby and the Expo WebView shell.

**Architecture:** A framework-free engine under `src/rounds/boxOnFire/` (seeded RNG, layer pool, generator, caption, liar count, round builder) is imported by both `src/App.jsx` and `server/storage/lobbyStore.js`, the same way `src/prompts/promptPicker.js` is today. Layer art lives in licence-checked packs under `public/assets/graphic-packs/mashup/<packId>/`, validated by a new lint that reuses `scripts/lib/pictureManifestLicense.cjs` and synced into `src/data/generatedMashupLayerManifests.js`. Per-layer freshness reuses the PR #114 never-repeat picker and history unchanged. React UI lives in `src/features/rounds/boxOnFire/`; `App.jsx` only branches to it. The round stays hidden until an enabled pack meets the launch minimums, so the code PR and the content PR can ship separately.

**Tech Stack:** Repo `jubbaChainsaw/PantsOnFire`, `main` at `e160920`. React 19 + Vite 5 + Tailwind + framer-motion (`src/`, ESM). Express 5 + Socket.IO lobby (`server/`, ESM). CommonJS tooling scripts (`scripts/*.cjs`). `sharp` (already a dependency) for image metadata and rasterising. Tests: dependency-free `node --test` via `npm test` (`node --test "tests/**/*.test.mjs"`). No new npm dependencies.

## Global Constraints

- Approved spec: `docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md` (approved by Jubba 30 Nov 2026, 18:22 Europe/London).
- Round id `boxonfire`; name exactly "Liar Liar, Box on Fire"; tagline "Open your box. Tell the truth, or set it alight." Never "Box of Lies".
- Liars: 1 for 3–6 players; 7–12 players get 2 with probability `0.4`, otherwise 1; a local host `liarCount` of 2+ wins (clamped to `1..floor(n/2)`). In 7+ lobbies the exact count stays SECRET until `liar-reveal`.
- Voting and scoring are reused unchanged: one vote per player; +1 for voting for a liar; +2 to each liar if not all liars are caught.
- Liar parity: same box art, same "Open my box" / close labels, same 6000 ms minimum dwell, no fire-crackle sound, no liar glow, all boxes preloaded before anyone can open.
- Never-repeat: per-layer ids `box-layer:<fnv1a32Hex(entryId)>` through `pickPrompt` (`BLOCK_GAMES = 2`, `UNSEEN_WEIGHT = 3`). Never record per-combo ids. One `promptKey` per round.
- Online privacy: `boxSeed` never leaves the server; `boxesByPlayerId` and `layerHistoryIds` are hidden from public snapshots until `liar-reveal`.
- Licensing: free sources only (Wikimedia Commons CC0 / public domain / CC BY, NASA, Smithsonian Open Access CC0, Pexels, Pixabay, Unsplash manual-only) or `pof-original` art. CC BY-SA is rejected for layers. No living or dead real people, no logos/trademarks, no copyrighted characters, no weapons, drugs, alcohol, blood, nudity, religious symbols, flags or national/ethnic costume. No paid stock, no AI generation, no spend.
- Cut-out layers: `.png`/`.webp` with alpha, long side ≥ 512 px, 2–400 KB. Backgrounds: `.jpg`/`.jpeg`/`.webp`, width ≥ 1024 px, 8–800 KB.
- Launch availability minimums per slot: background 4, container 6, subject 12, headwear 6, held 6.
- Branches: PR 1 `cursor/box-on-fire-v1` (Tasks 1–20), PR 2 `cursor/box-on-fire-content-v1` (Tasks 21–23). Local commits only. No push, PR, merge or deploy without Jubba's explicit approval.
- Keep pass-the-phone working at all times (`docs/ARCHITECTURE.md`). Do not touch Flash Frame packs, `src/data/pictureWaveRegistry.js`, billing, entitlements or theme DLC.
- TDD for every task: failing test first, run it red, minimal code, run it green, commit.

## PR split

One PR would be too big (engine + tooling + server + UI + about 100 images), so this is two PRs:

| PR | Branch | Tasks | What it ships | Player-visible? |
|---|---|---|---|---|
| 1 | `cursor/box-on-fire-v1` | 1–20 | Docs, engine, layer lint/sync/credits, liar logic, never-repeat, server round-type switch and host setting, all UI, dev preview harness | No. The round auto-hides because no layer pack exists yet |
| 2 | `cursor/box-on-fire-content-v1` (from `main` after PR 1 merges) | 21–23 | POF-original art rasteriser, layer importer, `mashup-core-v1` pack (102 layers), playbook, content QA | Yes. The pack meets the minimums, so the round switches on in both modes |

## File structure

**Create (PR 1):**

| File | Responsibility |
|---|---|
| `docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md` | Approved spec (copied verbatim) |
| `docs/superpowers/plans/2026-11-30-liar-liar-box-on-fire-implementation-plan.md` | This plan (copied verbatim) |
| `src/rounds/boxOnFire/seededRng.js` | mulberry32 RNG, `rngInt`, `rngChance`, `rngShuffle`, `makeClientRoundSeed` |
| `src/rounds/boxOnFire/layerHistoryIds.js` | Layer history ids, box id, round key, id collection |
| `src/rounds/boxOnFire/mashupCaption.js` | `articleFor`, `buildBoxTruth`, `buildBoxCaption` |
| `src/rounds/boxOnFire/boxOnFireCopy.js` | All player-facing strings and reveal timing constants |
| `src/rounds/boxOnFire/layerPool.js` | `buildLayerPool`, `isBoxOnFireAvailable`, `MIN_LAYERS_FOR_LAUNCH` |
| `src/rounds/boxOnFire/mashupGenerator.js` | `composeBox`, `toBox`, `generateBoxes`, `scanFallbackCombo`, `TINTS` |
| `src/rounds/boxOnFire/pickBoxLiarCount.js` | Liar count, liar assignment, declare order, liar-count hint |
| `src/rounds/boxOnFire/buildBoxOnFireRound.js` | Shared round builder for app and server |
| `src/rounds/boxOnFire/recordBoxHistory.js` | Records layer ids into the device history store |
| `src/rounds/boxOnFire/layerLayout.js` | Pure anchor/layout maths, CSS style mapping, preload source list |
| `src/features/rounds/boxOnFire/MysteryBoxStage.jsx` | Renders one box's layers |
| `src/features/rounds/boxOnFire/MysteryBox.jsx` | Box art with lid and empty interior |
| `src/features/rounds/boxOnFire/BoxRevealPanel.jsx` | Reveal step with preload gate, countdown and dwell |
| `src/features/rounds/boxOnFire/DeclareOrderPanel.jsx` | Discussion declaration order and hint |
| `src/features/rounds/boxOnFire/BoxGallery.jsx` | Results gallery |
| `src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx` | Dev-only harness for headless Chrome checks |
| `src/data/generatedMashupLayerManifests.js` | Generated by sync (starts as `[]`) |
| `scripts/lib/mashupLayerManifestLicense.cjs` | Layer manifest and file lint |
| `scripts/lintMashupLayerManifests.cjs` | Lint CLI |
| `scripts/syncMashupLayerManifests.cjs` | Sync CLI (adds image dimensions) |
| `public/assets/graphic-packs/mashup/README.md` | Folder rules |
| `public/assets/images/round-types/boxonfire-logo.svg` | POF-original round logo |
| `tests/fixtures/mashup/fixtureLayerManifest.mjs` | Programmatic fixture layer manifest |
| `tests/rounds/boxOnFire/*.test.mjs`, `tests/picture/mashupLayer*.test.mjs`, `tests/server/lobbyStore.boxOnFire.test.mjs` | Tests |

**Modify (PR 1):** `src/data/roundTypes.js`, `src/data/uiAssets.js`, `src/data/pictureLicenseCredits.js`, `scripts/lib/pictureManifestLicense.cjs`, `server/storage/lobbyStore.js`, `src/App.jsx`, `src/main.jsx`, `package.json`, `game-types-edit-sheet.csv`, `dist/` (rebuilt).

**Create (PR 2):** `scripts/rasterizeMashupArt.cjs`, `scripts/importMashupLayers.cjs`, `tools/mashup-art/svg/*.svg`, `tools/mashup-layer-import/mashup-core-v1.spec.json`, `public/assets/graphic-packs/mashup/mashup-core-v1/{manifest.json,import-attribution.json,layers/*}`, `docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md`, plus tests.

**Do not modify:** `src/prompts/*` (reused as-is), `scripts/lintPictureDlcManifests.cjs`, `scripts/syncPictureDlcManifests.cjs`, Flash Frame packs, `server/lobbyServer.js` (no new routes needed).

---

# PR 1: `cursor/box-on-fire-v1`

### Task 1: Branch, approved docs, edit-sheet row

**Files:**
- Create: `docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md`
- Create: `docs/superpowers/plans/2026-11-30-liar-liar-box-on-fire-implementation-plan.md`
- Modify: `game-types-edit-sheet.csv` (append one row)
- Test: `tests/rounds/boxOnFire/docs.test.mjs`

**Interfaces:**
- Consumes: the approved spec and this plan (text supplied in the agent brief).
- Produces: committed docs that later reviewers check against.

- [ ] **Step 1: Create the branch from an up-to-date main**

```bash
git checkout main
git pull --ff-only
git checkout -b cursor/box-on-fire-v1
npm install
npm test
```

Expected: the existing suite passes (94/94 at Wave 4; record the actual baseline count in the PR notes).

- [ ] **Step 2: Write the failing test**

```js
// tests/rounds/boxOnFire/docs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const SPEC = 'docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md';
const PLAN = 'docs/superpowers/plans/2026-11-30-liar-liar-box-on-fire-implementation-plan.md';

test('approved Box on Fire spec and plan are committed', () => {
  assert.ok(existsSync(SPEC), 'spec missing');
  assert.ok(existsSync(PLAN), 'plan missing');
  assert.match(readFileSync(SPEC, 'utf8'), /APPROVED by Jubba on 30 Nov 2026/);
});

test('game types edit sheet lists boxonfire', () => {
  const csv = readFileSync('game-types-edit-sheet.csv', 'utf8');
  assert.match(csv, /^boxonfire,"Liar Liar, Box on Fire",/m);
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/docs.test.mjs`
Expected: FAIL with `spec missing`.

- [ ] **Step 4: Add the docs and the CSV row**

Copy the approved spec and this plan verbatim to the two paths above. Append this exact line to `game-types-edit-sheet.csv`:

```csv
boxonfire,"Liar Liar, Box on Fire","Open your box. Tell the truth, or set it alight.",Offline + Online,Players privately open a mystery box (liars get an empty box) -> declare in order + discussion -> voting -> liar reveal -> box gallery,"Describe what is in your box. Liars got an empty box and must invent theirs. Vote for whoever made theirs up.",Mystery-box stingers about thinking on your feet,"Tests improvisation; every box is different, liar count secret in 7+ lobbies",,,,
```

- [ ] **Step 5: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/docs.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md docs/superpowers/plans/2026-11-30-liar-liar-box-on-fire-implementation-plan.md game-types-edit-sheet.csv tests/rounds/boxOnFire/docs.test.mjs
git commit -m "docs: add approved Liar Liar, Box on Fire spec and plan"
```

### Task 2: Seeded RNG

**Files:**
- Create: `src/rounds/boxOnFire/seededRng.js`
- Test: `tests/rounds/boxOnFire/seededRng.test.mjs`

**Interfaces:**
- Produces: `createSeededRng(seed: number) => () => number` (values in `[0, 1)`), `rngInt(rng, maxExclusive) => number`, `rngChance(rng, p) => boolean`, `rngShuffle(rng, items) => any[]`, `makeClientRoundSeed(cryptoImpl?) => number` (uint32).

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/seededRng.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRng, rngInt, rngChance, rngShuffle, makeClientRoundSeed,
} from '../../../src/rounds/boxOnFire/seededRng.js';

const take = (rng, n) => Array.from({ length: n }, () => rng());

test('same seed gives the same sequence', () => {
  assert.deepEqual(take(createSeededRng(42), 5), take(createSeededRng(42), 5));
});

test('different seeds give different sequences, including seed 0', () => {
  assert.notDeepEqual(take(createSeededRng(1), 5), take(createSeededRng(2), 5));
  const zero = take(createSeededRng(0), 5);
  assert.equal(new Set(zero).size, 5);
});

test('values stay in [0, 1)', () => {
  const rng = createSeededRng(7);
  for (let i = 0; i < 5000; i += 1) {
    const v = rng();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('rngInt, rngChance and rngShuffle are bounded and deterministic', () => {
  const rng = createSeededRng(9);
  for (let i = 0; i < 1000; i += 1) {
    const n = rngInt(rng, 6);
    assert.ok(Number.isInteger(n) && n >= 0 && n < 6);
  }
  assert.equal(rngInt(rng, 0), 0);
  assert.equal(typeof rngChance(rng, 0.5), 'boolean');
  const items = ['a', 'b', 'c', 'd', 'e'];
  const one = rngShuffle(createSeededRng(3), items);
  const two = rngShuffle(createSeededRng(3), items);
  assert.deepEqual(one, two);
  assert.deepEqual([...one].sort(), items);
  assert.deepEqual(items, ['a', 'b', 'c', 'd', 'e'], 'input must not be mutated');
});

test('makeClientRoundSeed uses crypto.getRandomValues when present', () => {
  const fake = { getRandomValues: (arr) => { arr[0] = 123456789; return arr; } };
  assert.equal(makeClientRoundSeed(fake), 123456789);
  const fallback = makeClientRoundSeed(null);
  assert.ok(Number.isInteger(fallback) && fallback >= 0 && fallback <= 0xffffffff);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/seededRng.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/rounds/boxOnFire/seededRng.js`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/seededRng.js
export function createSeededRng(seed) {
  let state = Number(seed) >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngInt(rng, maxExclusive) {
  const max = Math.floor(Number(maxExclusive));
  if (!Number.isFinite(max) || max <= 0) return 0;
  return Math.min(max - 1, Math.floor(rng() * max));
}

export function rngChance(rng, probability) {
  return rng() < probability;
}

export function rngShuffle(rng, items = []) {
  const clone = [...items];
  for (let i = clone.length - 1; i > 0; i -= 1) {
    const j = rngInt(rng, i + 1);
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone;
}

export function makeClientRoundSeed(cryptoImpl = globalThis.crypto) {
  if (cryptoImpl && typeof cryptoImpl.getRandomValues === 'function') {
    const out = new Uint32Array(1);
    cryptoImpl.getRandomValues(out);
    return out[0] >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/seededRng.test.mjs`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/seededRng.js tests/rounds/boxOnFire/seededRng.test.mjs
git commit -m "feat(box-on-fire): add seeded mulberry32 RNG helpers"
```

### Task 3: Layer history ids and round key

**Files:**
- Create: `src/rounds/boxOnFire/layerHistoryIds.js`
- Test: `tests/rounds/boxOnFire/layerHistoryIds.test.mjs`

**Interfaces:**
- Consumes: `fnv1a32Hex`, `isValidPromptId` from `src/prompts/promptId.js`.
- Produces: `makeLayerHistoryId(entryId) => 'box-layer:xxxxxxxx'`, `makeBoxId(box) => 'boxonfire:xxxxxxxx'`, `makeBoxRoundKey(boxes[]) => 'boxonfire:xxxxxxxx'`, `collectBoxLayerHistoryIds(boxesByPlayerId) => string[]` (sorted, unique). A box is `{ empty: true }` or `{ empty: false, layers: { background, container, subject, headwear, held }, tint, layerHistoryIds, ... }`.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/layerHistoryIds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidPromptId } from '../../../src/prompts/promptId.js';
import {
  makeLayerHistoryId, makeBoxId, makeBoxRoundKey, collectBoxLayerHistoryIds,
} from '../../../src/rounds/boxOnFire/layerHistoryIds.js';

const boxA = { empty: false, tint: 'purple', layers: { background: 'bg-moon', container: 'ct-custard', subject: 'sb-dino', headwear: 'hw-top-hat', held: null } };
const boxB = { empty: false, tint: null, layers: { background: 'bg-beach', container: 'ct-teacup', subject: 'sb-octopus', headwear: null, held: 'hd-trumpet' } };

test('layer history ids fit the never-repeat id pattern and are stable', () => {
  const id = makeLayerHistoryId('sb-dino');
  assert.match(id, /^box-layer:[0-9a-f]{8}$/);
  assert.equal(isValidPromptId(id), true);
  assert.equal(makeLayerHistoryId('sb-dino'), id);
  assert.notEqual(makeLayerHistoryId('sb-penguin'), id);
});

test('box ids and round keys are valid, order-independent and change with content', () => {
  assert.equal(isValidPromptId(makeBoxId(boxA)), true);
  const key = makeBoxRoundKey([boxA, boxB, { empty: true }]);
  assert.match(key, /^boxonfire:[0-9a-f]{8}$/);
  assert.equal(makeBoxRoundKey([{ empty: true }, boxB, boxA]), key);
  const changed = { ...boxB, layers: { ...boxB.layers, held: 'hd-kite' } };
  assert.notEqual(makeBoxRoundKey([boxA, changed, { empty: true }]), key);
});

test('collectBoxLayerHistoryIds returns sorted unique valid ids and skips empty boxes', () => {
  const ids = collectBoxLayerHistoryIds({
    p1: { layerHistoryIds: ['box-layer:00000002', 'box-layer:00000001'] },
    p2: { layerHistoryIds: ['box-layer:00000001', 'not valid'] },
    p3: { empty: true },
  });
  assert.deepEqual(ids, ['box-layer:00000001', 'box-layer:00000002']);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/layerHistoryIds.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/layerHistoryIds.js
import { fnv1a32Hex, isValidPromptId } from '../../prompts/promptId.js';

export const LAYER_HISTORY_PREFIX = 'box-layer';
export const BOX_ROUND_KEY_PREFIX = 'boxonfire';

export function makeLayerHistoryId(entryId) {
  return `${LAYER_HISTORY_PREFIX}:${fnv1a32Hex(String(entryId ?? ''))}`;
}

function boxMaterial(box) {
  if (!box || box.empty) return 'empty';
  const layers = box.layers || {};
  const parts = Object.keys(layers)
    .filter((slot) => layers[slot])
    .sort()
    .map((slot) => `${slot}=${layers[slot]}`);
  if (box.tint) parts.push(`tint=${box.tint}`);
  return parts.join('|');
}

export function makeBoxId(box) {
  return `${BOX_ROUND_KEY_PREFIX}:${fnv1a32Hex(boxMaterial(box))}`;
}

export function makeBoxRoundKey(boxes = []) {
  const material = boxes.map(boxMaterial).sort().join('\n');
  return `${BOX_ROUND_KEY_PREFIX}:${fnv1a32Hex(material)}`;
}

export function collectBoxLayerHistoryIds(boxesByPlayerId = {}) {
  const ids = new Set();
  for (const box of Object.values(boxesByPlayerId || {})) {
    for (const id of box?.layerHistoryIds || []) {
      if (isValidPromptId(id)) ids.add(id);
    }
  }
  return [...ids].sort();
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/layerHistoryIds.test.mjs`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/layerHistoryIds.js tests/rounds/boxOnFire/layerHistoryIds.test.mjs
git commit -m "feat(box-on-fire): add per-layer never-repeat ids and round key"
```

### Task 4: Caption builder and player-facing copy

**Files:**
- Create: `src/rounds/boxOnFire/mashupCaption.js`
- Create: `src/rounds/boxOnFire/boxOnFireCopy.js`
- Test: `tests/rounds/boxOnFire/caption.test.mjs`, `tests/rounds/boxOnFire/copy.test.mjs`

**Interfaces:**
- Produces (caption): `articleFor(word) => 'a'|'an'`, `buildBoxTruth({ subject, container, headwear, held, background, tint }) => { subject, relation, container, headwear, held, scene }` (strings with articles), `buildBoxCaption(truth) => string`.
- Produces (copy): constants `BOX_ON_FIRE_ID`, `BOX_ON_FIRE_NAME`, `BOX_ON_FIRE_TAGLINE`, `EMPTY_BOX_PROMPT`, `EMPTY_BOX_LABEL`, `EMPTY_GALLERY_STAMP`, `VOIDED_ROUND_LINE`, `REVEAL_MIN_DWELL_MS = 6000`, `REVEAL_COUNTDOWN_FROM = 3`; functions `getDeclareHintText(hint)`, `getBoxRuleText()`, `getBoxInstructionLines(hint)`, `getBoxHostExamplePrompts()`, `getBoxRevealCopy({ box, onlineMode, isLast, nextPlayerName }) => { openLabel, closeLabel, bodyText }`.

- [ ] **Step 1: Write the failing tests**

```js
// tests/rounds/boxOnFire/caption.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { articleFor, buildBoxTruth, buildBoxCaption } from '../../../src/rounds/boxOnFire/mashupCaption.js';

const custard = { noun: 'bowl of custard', article: 'a', relation: 'standing in' };
const teacup = { noun: 'teacup', article: 'a', relation: 'sitting in' };
const bathtub = { noun: 'bathtub', article: 'a', relation: 'floating in' };

test('articleFor picks an before vowels', () => {
  assert.equal(articleFor('orange'), 'an');
  assert.equal(articleFor('purple'), 'a');
});

test('spec example caption with tint and headwear', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'dinosaur', article: 'a' }, container: custard,
    headwear: { noun: 'top hat', article: 'a' }, held: null,
    background: { scenePhrase: 'on the Moon' }, tint: { id: 'purple', label: 'purple' },
  });
  assert.equal(truth.subject, 'a purple dinosaur');
  assert.equal(buildBoxCaption(truth), 'A purple dinosaur standing in a bowl of custard, wearing a top hat, on the Moon.');
});

test('both extras join with and; manifest article an is kept', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'octopus', article: 'an' }, container: teacup,
    headwear: { noun: 'crown', article: 'a' }, held: { noun: 'trumpet', article: 'a' },
    background: { scenePhrase: 'in a car park' }, tint: null,
  });
  assert.equal(buildBoxCaption(truth), 'An octopus sitting in a teacup, wearing a crown and holding a trumpet, in a car park.');
});

test('held only and no extras', () => {
  const heldOnly = buildBoxTruth({
    subject: { noun: 'goose', article: 'a' }, container: bathtub, headwear: null,
    held: { noun: 'baguette', article: 'a' }, background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(heldOnly), 'A goose floating in a bathtub, holding a baguette, at the beach.');
  const none = buildBoxTruth({
    subject: { noun: 'goose', article: 'a' }, container: bathtub, headwear: null, held: null,
    background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(none), 'A goose floating in a bathtub, at the beach.');
});
```

```js
// tests/rounds/boxOnFire/copy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOX_ON_FIRE_NAME, EMPTY_BOX_PROMPT, REVEAL_MIN_DWELL_MS,
  getBoxRevealCopy, getDeclareHintText, getBoxInstructionLines,
} from '../../../src/rounds/boxOnFire/boxOnFireCopy.js';

const truthBox = { empty: false, caption: 'A goose floating in a bathtub, at the beach.' };
const liarBox = { empty: true };

test('name and dwell constants match the approved spec', () => {
  assert.equal(BOX_ON_FIRE_NAME, 'Liar Liar, Box on Fire');
  assert.equal(REVEAL_MIN_DWELL_MS, 6000);
});

test('truth-teller and liar get identical button labels (parity)', () => {
  for (const options of [
    { onlineMode: false, isLast: false, nextPlayerName: 'Sam' },
    { onlineMode: false, isLast: true, nextPlayerName: '' },
    { onlineMode: true, isLast: false, nextPlayerName: '' },
  ]) {
    const t = getBoxRevealCopy({ box: truthBox, ...options });
    const l = getBoxRevealCopy({ box: liarBox, ...options });
    assert.equal(t.openLabel, l.openLabel);
    assert.equal(t.closeLabel, l.closeLabel);
  }
  assert.equal(getBoxRevealCopy({ box: truthBox }).bodyText, truthBox.caption);
  assert.equal(getBoxRevealCopy({ box: liarBox }).bodyText, EMPTY_BOX_PROMPT);
  assert.equal(getBoxRevealCopy({ box: null }).bodyText, '');
});

test('hint text never states an exact liar count in big lobbies', () => {
  assert.match(getDeclareHintText('maybe-two'), /might be more than one empty box/);
  assert.doesNotMatch(getDeclareHintText('maybe-two'), /\b2 liars\b|two liars/i);
  assert.equal(getBoxInstructionLines('one').length, 3);
  assert.equal(getBoxInstructionLines('maybe-two').length, 4);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test tests/rounds/boxOnFire/caption.test.mjs tests/rounds/boxOnFire/copy.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/mashupCaption.js
export function articleFor(word) {
  return /^[aeiou]/i.test(String(word || '').trim()) ? 'an' : 'a';
}

export function withArticle(article, phrase) {
  const text = String(phrase || '').trim();
  if (!text) return '';
  return article ? `${article} ${text}` : text;
}

function capitalise(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function phraseFor(layer) {
  if (!layer) return null;
  return withArticle(layer.article ?? articleFor(layer.noun), layer.noun);
}

export function buildBoxTruth({ subject, container, headwear = null, held = null, background, tint = null }) {
  const subjectNoun = tint ? `${tint.label} ${subject.noun}` : subject.noun;
  const subjectArticle = tint ? articleFor(tint.label) : (subject.article ?? articleFor(subject.noun));
  return {
    subject: withArticle(subjectArticle, subjectNoun),
    relation: container.relation,
    container: phraseFor(container),
    headwear: phraseFor(headwear),
    held: phraseFor(held),
    scene: background?.scenePhrase || null,
  };
}

export function buildBoxCaption(truth) {
  const core = `${capitalise(truth.subject)} ${truth.relation} ${truth.container}`;
  const extras = [
    truth.headwear ? `wearing ${truth.headwear}` : null,
    truth.held ? `holding ${truth.held}` : null,
  ].filter(Boolean);
  const parts = [core, extras.length ? extras.join(' and ') : null, truth.scene].filter(Boolean);
  return `${parts.join(', ')}.`;
}
```

```js
// src/rounds/boxOnFire/boxOnFireCopy.js
export const BOX_ON_FIRE_ID = 'boxonfire';
export const BOX_ON_FIRE_NAME = 'Liar Liar, Box on Fire';
export const BOX_ON_FIRE_TAGLINE = 'Open your box. Tell the truth, or set it alight.';
export const EMPTY_BOX_PROMPT = 'Your box is EMPTY. Make up what is inside: weird, specific, confident.';
export const EMPTY_BOX_LABEL = 'Empty box';
export const EMPTY_GALLERY_STAMP = 'EMPTY: made it all up';
export const VOIDED_ROUND_LINE = 'The liar fled the scene! No points this round.';
export const REVEAL_MIN_DWELL_MS = 6000;
export const REVEAL_COUNTDOWN_FROM = 3;

export function getDeclareHintText(liarCountHint = 'one') {
  if (liarCountHint === 'maybe-two') return 'Careful: there might be more than one empty box tonight.';
  if (liarCountHint === 'host-set') return 'The host set the number of liars for this game.';
  return 'One of these boxes is empty. Find who made theirs up.';
}

export function getBoxRuleText() {
  return 'Liar Liar, Box on Fire: everyone opens a private box with a weird picture inside. Liars got an empty box and must invent theirs.';
}

export function getBoxInstructionLines(liarCountHint = 'one') {
  const lines = [
    'Everyone opens a private mystery box with a weird mashup picture inside.',
    'Liars get an empty box and must make up what was inside.',
    'Declare your box in order, grill each other, then vote for the liar.',
  ];
  if (liarCountHint === 'maybe-two') lines.push(getDeclareHintText('maybe-two'));
  return lines;
}

export function getBoxHostExamplePrompts() {
  return {
    normal: 'A purple dinosaur standing in a bowl of custard, wearing a top hat',
    liar: 'Empty box: make it up',
  };
}

export function getBoxRevealCopy({ box, onlineMode = false, isLast = false, nextPlayerName = '' } = {}) {
  let closeLabel = `Close box & pass to ${nextPlayerName}`;
  if (onlineMode) closeLabel = 'Close my box';
  else if (isLast) closeLabel = 'Close box & start discussion';
  return {
    openLabel: 'Open my box',
    closeLabel,
    bodyText: !box ? '' : box.empty ? EMPTY_BOX_PROMPT : box.caption,
  };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `node --test tests/rounds/boxOnFire/caption.test.mjs tests/rounds/boxOnFire/copy.test.mjs`
Expected: PASS (4 + 3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/mashupCaption.js src/rounds/boxOnFire/boxOnFireCopy.js tests/rounds/boxOnFire/caption.test.mjs tests/rounds/boxOnFire/copy.test.mjs
git commit -m "feat(box-on-fire): add caption builder and parity-safe player copy"
```

### Task 5: Mashup layer manifest lint library

**Files:**
- Create: `scripts/lib/mashupLayerManifestLicense.cjs`
- Create: `tests/fixtures/mashup/fixtureLayerManifest.mjs`
- Test: `tests/picture/mashupLayerManifestLicense.test.mjs`

**Interfaces:**
- Consumes: `collectSourceProblems`, `RIGHTS_DENYLIST` from `scripts/lib/pictureManifestLicense.cjs` (unchanged).
- Produces:
  - Constants: `MASHUP_CATEGORY = 'mashup-layers'`, `LAYER_SLOTS`, `SLOT_ID_PREFIX`, `SIZE_CLASSES`, `POF_ORIGINAL = 'pof-original'`, `BLOCKED_LAYER_LICENSE_TYPES = ['cc-by-sa']`, `CUTOUT_MIN_BYTES = 2048`, `CUTOUT_MAX_BYTES = 409600`, `BACKGROUND_MIN_BYTES = 8192`, `BACKGROUND_MAX_BYTES = 819200`, `CUTOUT_MIN_LONG_SIDE = 512`, `BACKGROUND_MIN_WIDTH = 1024`.
  - `collectLayerSourceProblems(source, label, extra) => string[]`
  - `collectLayerEntryProblems(entry, index) => string[]`
  - `lintMashupManifest(manifest) => { ok, problems }` (structure and licence only, synchronous)
  - `lintMashupManifestWithFiles(manifest, { repoRoot, sharpImpl }) => Promise<{ ok, problems, dimsByEntryId }>`
  - `findMashupManifestFiles(repoRoot) => string[]` (sorted)
- Manifest shape (one per pack, at `public/assets/graphic-packs/mashup/<id>/manifest.json`):

```json
{
  "id": "mashup-core-v1",
  "label": "Box on Fire: core layers",
  "category": "mashup-layers",
  "basePath": "/assets/graphic-packs/mashup/mashup-core-v1",
  "enabled": true,
  "entries": [
    {
      "entryId": "sb-dinosaur",
      "slot": "subject",
      "file": "layers/sb-dinosaur.png",
      "noun": "dinosaur",
      "article": "a",
      "sizeClass": "medium",
      "normality": 1,
      "tags": ["animal"],
      "incompatibleTags": ["hot"],
      "tintable": true,
      "heightFrac": 0.5,
      "anchors": { "head": { "x": 0.7, "y": 0.12, "angle": -6 }, "hold": { "x": 0.42, "y": 0.55 }, "base": { "x": 0.5, "y": 0.97 } },
      "source": { "provider": "smithsonian", "providerId": "nmnh-xxxx", "contributor": "Smithsonian NMNH", "sourcePageUrl": "https://www.si.edu/object/xxxx", "license": "CC0 1.0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "licenseType": "smithsonian-cc0", "subjectRights": "none", "attributionRequired": false, "rightsNotes": "Background removed locally with rembg." }
    }
  ]
}
```

  - Slot-specific fields: `subject`: `sizeClass`, `heightFrac` (0–1], `anchors.head|hold|base`, optional `tintable`. `container`: `relation` (for example "standing in"), `holds` (non-empty subset of `small|medium|large`), `seat` point, `widthFrac` (0–1], optional `frontFile`. `headwear` / `held`: `grip` point, `scale` (0–2]. `background`: `scenePhrase` starting with on/in/at/under/inside. All entries: `entryId` (prefix `bg-|ct-|sb-|hw-|hd-` by slot), `slot`, `file`, `normality` integer 0–3 (0 = absurd, 3 = very normal), `tags`, `incompatibleTags`, optional `adultOnly`, `source`. All points are fractions of the layer image: `{ x: 0..1, y: 0..1, angle?: -45..45 }`.
  - POF-original source: `{ provider: 'pof-original', providerId: 'pof-art-<slug>', contributor: 'Pants on Fire', license: 'POF original artwork', licenseType: 'pof-original', subjectRights: 'none', attributionRequired: false, rightsNotes }`. URLs are optional for POF-original art.

- [ ] **Step 1: Write the fixture**

```js
// tests/fixtures/mashup/fixtureLayerManifest.mjs
const POF_SOURCE = Object.freeze({
  provider: 'pof-original',
  providerId: 'pof-art-fixture',
  contributor: 'Pants on Fire',
  license: 'POF original artwork',
  licenseType: 'pof-original',
  subjectRights: 'none',
  attributionRequired: false,
  rightsNotes: 'Test fixture, no file on disk.',
});

const pad = (n) => String(n).padStart(2, '0');

export function buildFixtureManifest({
  subjects = 14, containers = 8, headwear = 8, held = 8, backgrounds = 6,
  id = 'mashup-fixture', enabled = true,
} = {}) {
  const entries = [];
  for (let i = 1; i <= backgrounds; i += 1) {
    entries.push({ entryId: `bg-fx-${pad(i)}`, slot: 'background', file: `layers/bg-fx-${pad(i)}.jpg`, scenePhrase: `in fixture place ${i}`, normality: 1, tags: [], incompatibleTags: [], width: 1600, height: 1200, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= containers; i += 1) {
    entries.push({ entryId: `ct-fx-${pad(i)}`, slot: 'container', file: `layers/ct-fx-${pad(i)}.png`, noun: `fixture tub ${i}`, article: 'a', relation: 'sitting in', holds: ['small', 'medium', 'large'], seat: { x: 0.5, y: 0.45 }, widthFrac: 0.5, normality: 1, tags: i === 1 ? ['hot'] : [], incompatibleTags: [], width: 800, height: 600, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= subjects; i += 1) {
    const animal = i % 2 === 1;
    entries.push({ entryId: `sb-fx-${pad(i)}`, slot: 'subject', file: `layers/sb-fx-${pad(i)}.png`, noun: `fixture critter ${i}`, article: 'a', sizeClass: 'medium', normality: 1, tags: animal ? ['animal'] : [], incompatibleTags: animal ? ['hot'] : [], tintable: true, heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.1 }, hold: { x: 0.35, y: 0.55 }, base: { x: 0.5, y: 0.98 } }, width: 600, height: 800, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= headwear; i += 1) {
    entries.push({ entryId: `hw-fx-${pad(i)}`, slot: 'headwear', file: `layers/hw-fx-${pad(i)}.png`, noun: `fixture hat ${i}`, article: 'a', grip: { x: 0.5, y: 0.9 }, scale: 0.35, normality: 1, tags: [], incompatibleTags: [], width: 600, height: 512, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= held; i += 1) {
    entries.push({ entryId: `hd-fx-${pad(i)}`, slot: 'held', file: `layers/hd-fx-${pad(i)}.png`, noun: `fixture thing ${i}`, article: 'a', grip: { x: 0.5, y: 0.6 }, scale: 0.3, normality: 1, tags: [], incompatibleTags: [], width: 512, height: 600, source: { ...POF_SOURCE } });
  }
  return { id, label: `Fixture ${id}`, category: 'mashup-layers', basePath: `/assets/graphic-packs/mashup/${id}`, enabled, entries };
}
```

- [ ] **Step 2: Write the failing test**

```js
// tests/picture/mashupLayerManifestLicense.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';

const require = createRequire(import.meta.url);
const {
  lintMashupManifest, lintMashupManifestWithFiles, findMashupManifestFiles,
} = require('../../scripts/lib/mashupLayerManifestLicense.cjs');

const clone = (value) => JSON.parse(JSON.stringify(value));
const firstOf = (manifest, slot) => manifest.entries.find((entry) => entry.slot === slot);

test('the fixture manifest is valid', () => {
  const result = lintMashupManifest(buildFixtureManifest());
  assert.deepEqual(result.problems, []);
  assert.equal(result.ok, true);
});

test('rejects wrong category, duplicate ids and bad slot prefixes', () => {
  const manifest = clone(buildFixtureManifest());
  manifest.category = 'picture';
  manifest.entries[1].entryId = manifest.entries[0].entryId;
  firstOf(manifest, 'subject').entryId = 'hat-wrong';
  const { ok, problems } = lintMashupManifest(manifest);
  assert.equal(ok, false);
  assert.ok(problems.some((p) => p.includes('unsupported category "picture"')));
  assert.ok(problems.some((p) => p.includes('duplicate entryId')));
  assert.ok(problems.some((p) => p.includes('entryId must start with "sb-"')));
});

test('rejects CC BY-SA, people and denylisted text for layers', () => {
  const manifest = clone(buildFixtureManifest());
  firstOf(manifest, 'held').source = {
    provider: 'wikimedia', providerId: 'File:Thing.png', contributor: 'Someone',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Thing.png', license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', licenseType: 'cc-by-sa',
    subjectRights: 'public-domain-person', attributionRequired: true, attributionText: 'Someone, CC BY-SA 4.0',
  };
  firstOf(manifest, 'headwear').noun = 'Taylor Swift hat';
  const { problems } = lintMashupManifest(manifest);
  assert.ok(problems.some((p) => p.includes('licenseType "cc-by-sa" is not allowed for mashup layers')));
  assert.ok(problems.some((p) => p.includes('subjectRights must be "none" for mashup layers')));
  assert.ok(problems.some((p) => p.includes('denylist match (taylor-swift)')));
});

test('rejects a POF-original source with the wrong licence type', () => {
  const manifest = clone(buildFixtureManifest());
  firstOf(manifest, 'held').source.licenseType = 'cc0';
  const { problems } = lintMashupManifest(manifest);
  assert.ok(problems.some((p) => p.includes('pof-original sources must use licenseType "pof-original"')));
});

test('rejects missing slot fields and out-of-range anchors', () => {
  const manifest = clone(buildFixtureManifest());
  delete firstOf(manifest, 'container').relation;
  firstOf(manifest, 'container').holds = ['huge'];
  firstOf(manifest, 'subject').anchors.head = { x: 1.4, y: 0.1 };
  firstOf(manifest, 'background').scenePhrase = 'the Moon';
  firstOf(manifest, 'headwear').normality = 7;
  const { problems } = lintMashupManifest(manifest);
  for (const needle of ['missing relation', 'holds must be a non-empty subset', 'anchors.head must be a point', 'scenePhrase must start with', 'normality must be an integer 0-3']) {
    assert.ok(problems.some((p) => p.includes(needle)), `expected a problem containing "${needle}"`);
  }
});

async function writeNoisyPng(filePath, { width, height, alpha = true, noisyRows = 40 }) {
  const channels = alpha ? 4 : 3;
  const raw = Buffer.alloc(width * height * channels, 0);
  randomBytes(width * noisyRows * channels).copy(raw, 0);
  await sharp(raw, { raw: { width, height, channels } }).png().toFile(filePath);
}

async function writeNoisyJpeg(filePath, { width, height }) {
  const raw = Buffer.alloc(width * height * 3, 128);
  randomBytes(width * 60 * 3).copy(raw, 0);
  await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 60 }).toFile(filePath);
}

test('file checks: alpha, long side, background width, missing files, front layer size', async () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'pof-mashup-'));
  const layersDir = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'mashup', 'mashup-fixture', 'layers');
  mkdirSync(layersDir, { recursive: true });
  const manifest = clone(buildFixtureManifest({ subjects: 1, containers: 1, headwear: 1, held: 1, backgrounds: 1 }));
  await writeNoisyJpeg(path.join(layersDir, 'bg-fx-01.jpg'), { width: 800, height: 600 });
  await writeNoisyPng(path.join(layersDir, 'ct-fx-01.png'), { width: 800, height: 600 });
  await writeNoisyPng(path.join(layersDir, 'ct-fx-01-front.png'), { width: 700, height: 600 });
  firstOf(manifest, 'container').frontFile = 'layers/ct-fx-01-front.png';
  await writeNoisyPng(path.join(layersDir, 'sb-fx-01.png'), { width: 600, height: 800, alpha: false });
  await writeNoisyPng(path.join(layersDir, 'hw-fx-01.png'), { width: 300, height: 256 });
  const result = await lintMashupManifestWithFiles(manifest, { repoRoot });
  const has = (needle) => result.problems.some((p) => p.includes(needle));
  assert.equal(result.ok, false);
  assert.ok(has('bg-fx-01: background width 800 is below 1024'));
  assert.ok(has('sb-fx-01: cut-out layer has no alpha channel'));
  assert.ok(has('hw-fx-01: long side 300 is below 512'));
  assert.ok(has('hd-fx-01: file missing on disk'));
  assert.ok(has('ct-fx-01: front layer must match the back layer size'));
  assert.deepEqual(result.dimsByEntryId['ct-fx-01'], { width: 800, height: 600 });
});

test('findMashupManifestFiles returns [] when there is no mashup folder', () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'pof-mashup-empty-'));
  assert.deepEqual(findMashupManifestFiles(repoRoot), []);
  const dir = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'mashup', 'b-pack');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'manifest.json'), '{}');
  assert.equal(findMashupManifestFiles(repoRoot).length, 1);
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `node --test tests/picture/mashupLayerManifestLicense.test.mjs`
Expected: FAIL with `Cannot find module '../../scripts/lib/mashupLayerManifestLicense.cjs'`.

- [ ] **Step 4: Implement**

```js
// scripts/lib/mashupLayerManifestLicense.cjs
const fs = require('fs');
const path = require('path');
const { collectSourceProblems, RIGHTS_DENYLIST } = require('./pictureManifestLicense.cjs');

const MASHUP_CATEGORY = 'mashup-layers';
const LAYER_SLOTS = Object.freeze(['background', 'container', 'subject', 'headwear', 'held']);
const SLOT_ID_PREFIX = Object.freeze({ background: 'bg-', container: 'ct-', subject: 'sb-', headwear: 'hw-', held: 'hd-' });
const SIZE_CLASSES = Object.freeze(['small', 'medium', 'large']);
const POF_ORIGINAL = 'pof-original';
const BLOCKED_LAYER_LICENSE_TYPES = Object.freeze(['cc-by-sa']);
const CUTOUT_EXTENSIONS = Object.freeze(['.png', '.webp']);
const BACKGROUND_EXTENSIONS = Object.freeze(['.jpg', '.jpeg', '.webp']);
const CUTOUT_MIN_BYTES = 2 * 1024;
const CUTOUT_MAX_BYTES = 400 * 1024;
const BACKGROUND_MIN_BYTES = 8 * 1024;
const BACKGROUND_MAX_BYTES = 800 * 1024;
const CUTOUT_MIN_LONG_SIDE = 512;
const BACKGROUND_MIN_WIDTH = 1024;
const SCENE_PHRASE_PATTERN = /^(on|in|at|under|inside) \S/;
const ENTRY_ID_PATTERN = /^[a-z]{2}-[a-z0-9-]+$/;

function denylist(text, label) {
  if (text === undefined || text === null) return [];
  return RIGHTS_DENYLIST.filter((rule) => rule.pattern.test(String(text)))
    .map((rule) => `${label}: denylist match (${rule.id}): ${rule.reason}`);
}

function isUnitPoint(point) {
  if (!point || typeof point !== 'object') return false;
  const { x, y, angle = 0 } = point;
  return [x, y].every((v) => typeof v === 'number' && v >= 0 && v <= 1)
    && typeof angle === 'number' && angle >= -45 && angle <= 45;
}

function isFraction(value, max = 1) {
  return typeof value === 'number' && value > 0 && value <= max;
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function collectPofOriginalProblems(source, label) {
  const problems = [];
  if (source.licenseType !== POF_ORIGINAL) problems.push(`${label}: pof-original sources must use licenseType "pof-original"`);
  if (source.provider !== POF_ORIGINAL) problems.push(`${label}: pof-original sources must use provider "pof-original"`);
  if (!nonEmpty(source.providerId)) problems.push(`${label}: missing providerId`);
  if (!nonEmpty(source.contributor)) problems.push(`${label}: missing contributor`);
  if (!nonEmpty(source.license)) problems.push(`${label}: missing license`);
  return problems;
}

function collectLayerSourceProblems(source, label, extra = {}) {
  if (!source || typeof source !== 'object') return [`${label}: source is missing or not an object`];
  const problems = [];
  if (source.provider === POF_ORIGINAL || source.licenseType === POF_ORIGINAL) {
    problems.push(...collectPofOriginalProblems(source, label));
  } else {
    problems.push(...collectSourceProblems(source, label, { main: extra.noun, hint: extra.scenePhrase, mainMediaFile: extra.file }));
    if (BLOCKED_LAYER_LICENSE_TYPES.includes(source.licenseType)) {
      problems.push(`${label}: licenseType "${source.licenseType}" is not allowed for mashup layers (share-alike composites)`);
    }
  }
  if (source.subjectRights !== 'none') problems.push(`${label}: subjectRights must be "none" for mashup layers`);
  for (const field of ['contributor', 'rightsNotes', 'attributionText']) {
    problems.push(...denylist(source[field], `${label}.${field}`));
  }
  return problems;
}

function collectSlotProblems(entry, id) {
  const problems = [];
  const need = (field) => { if (!nonEmpty(entry[field])) problems.push(`${id}: missing ${field}`); };
  if (entry.slot === 'background') {
    if (!SCENE_PHRASE_PATTERN.test(String(entry.scenePhrase || ''))) problems.push(`${id}: scenePhrase must start with on/in/at/under/inside`);
    return problems;
  }
  need('noun');
  if (!['a', 'an', ''].includes(entry.article)) problems.push(`${id}: article must be "a", "an" or ""`);
  if (entry.slot === 'subject') {
    if (!SIZE_CLASSES.includes(entry.sizeClass)) problems.push(`${id}: sizeClass must be small, medium or large`);
    if (!isFraction(entry.heightFrac)) problems.push(`${id}: heightFrac must be in (0, 1]`);
    for (const anchor of ['head', 'hold', 'base']) {
      if (!isUnitPoint(entry.anchors?.[anchor])) problems.push(`${id}: anchors.${anchor} must be a point {x,y} in 0..1`);
    }
    if (entry.tintable !== undefined && typeof entry.tintable !== 'boolean') problems.push(`${id}: tintable must be boolean`);
  }
  if (entry.slot === 'container') {
    need('relation');
    if (!Array.isArray(entry.holds) || !entry.holds.length || entry.holds.some((s) => !SIZE_CLASSES.includes(s))) {
      problems.push(`${id}: holds must be a non-empty subset of small/medium/large`);
    }
    if (!isUnitPoint(entry.seat)) problems.push(`${id}: seat must be a point {x,y} in 0..1`);
    if (!isFraction(entry.widthFrac)) problems.push(`${id}: widthFrac must be in (0, 1]`);
    if (entry.frontFile !== undefined && !nonEmpty(entry.frontFile)) problems.push(`${id}: frontFile must be a file name`);
  }
  if (entry.slot === 'headwear' || entry.slot === 'held') {
    if (!isUnitPoint(entry.grip)) problems.push(`${id}: grip must be a point {x,y} in 0..1`);
    if (!isFraction(entry.scale, 2)) problems.push(`${id}: scale must be in (0, 2]`);
  }
  return problems;
}

function collectLayerEntryProblems(entry, index) {
  if (!entry || typeof entry !== 'object') return [`entries[${index}]: entry must be an object`];
  const id = entry.entryId ? String(entry.entryId) : `entries[${index}]`;
  const problems = [];
  if (!LAYER_SLOTS.includes(entry.slot)) {
    problems.push(`${id}: slot must be one of ${LAYER_SLOTS.join(', ')}`);
    return problems;
  }
  if (!ENTRY_ID_PATTERN.test(String(entry.entryId || ''))) problems.push(`${id}: entryId must be lowercase kebab-case`);
  if (!String(entry.entryId || '').startsWith(SLOT_ID_PREFIX[entry.slot])) {
    problems.push(`${id}: entryId must start with "${SLOT_ID_PREFIX[entry.slot]}"`);
  }
  if (!nonEmpty(entry.file)) problems.push(`${id}: missing file`);
  if (!Number.isInteger(entry.normality) || entry.normality < 0 || entry.normality > 3) problems.push(`${id}: normality must be an integer 0-3`);
  for (const field of ['tags', 'incompatibleTags']) {
    if (!Array.isArray(entry[field]) || entry[field].some((tag) => !nonEmpty(tag))) problems.push(`${id}: ${field} must be an array of strings`);
  }
  if (entry.adultOnly !== undefined && typeof entry.adultOnly !== 'boolean') problems.push(`${id}: adultOnly must be boolean`);
  problems.push(...collectSlotProblems(entry, id));
  for (const field of ['noun', 'scenePhrase', 'relation', 'file', 'frontFile']) {
    problems.push(...denylist(entry[field], `${id}.${field}`));
  }
  problems.push(...collectLayerSourceProblems(entry.source, `${id}.source`, entry));
  return problems;
}

function lintMashupManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') return { ok: false, problems: ['manifest is not an object'] };
  const problems = [];
  if (!nonEmpty(manifest.id)) problems.push('missing id');
  if (!nonEmpty(manifest.label)) problems.push('missing label');
  if (manifest.category !== MASHUP_CATEGORY) problems.push(`unsupported category "${manifest.category ?? ''}"`);
  if (!String(manifest.basePath || '').startsWith('/assets/graphic-packs/mashup/')) {
    problems.push('basePath must start with /assets/graphic-packs/mashup/');
  }
  if (!Array.isArray(manifest.entries) || !manifest.entries.length) {
    problems.push('entries must be a non-empty array');
    return { ok: false, problems };
  }
  const seen = new Set();
  manifest.entries.forEach((entry, index) => {
    const entryId = entry?.entryId;
    if (entryId && seen.has(entryId)) problems.push(`duplicate entryId "${entryId}"`);
    if (entryId) seen.add(entryId);
    problems.push(...collectLayerEntryProblems(entry, index));
  });
  return { ok: problems.length === 0, problems };
}

function resolveLayerPath(repoRoot, basePath, file) {
  return path.join(repoRoot, 'public', String(basePath || '').replace(/^\/+/, ''), file);
}

async function inspectFile(filePath, { background, label, sharpImpl }) {
  const problems = [];
  const extension = path.extname(filePath).toLowerCase();
  const allowed = background ? BACKGROUND_EXTENSIONS : CUTOUT_EXTENSIONS;
  if (!allowed.includes(extension)) problems.push(`${label}: extension "${extension}" not allowed (${allowed.join(', ')})`);
  if (!fs.existsSync(filePath)) return { problems: [...problems, `${label}: file missing on disk: ${path.basename(filePath)}`], dims: null };
  const { size } = fs.statSync(filePath);
  const [min, max] = background ? [BACKGROUND_MIN_BYTES, BACKGROUND_MAX_BYTES] : [CUTOUT_MIN_BYTES, CUTOUT_MAX_BYTES];
  if (size < min) problems.push(`${label}: file is ${size} bytes, below ${min}`);
  if (size > max) problems.push(`${label}: file is ${size} bytes, above ${max}`);
  const meta = await sharpImpl(filePath).metadata();
  const dims = { width: meta.width, height: meta.height };
  if (background) {
    if (meta.width < BACKGROUND_MIN_WIDTH) problems.push(`${label}: background width ${meta.width} is below ${BACKGROUND_MIN_WIDTH}`);
  } else {
    if (!meta.hasAlpha) problems.push(`${label}: cut-out layer has no alpha channel`);
    const longSide = Math.max(meta.width, meta.height);
    if (longSide < CUTOUT_MIN_LONG_SIDE) problems.push(`${label}: long side ${longSide} is below ${CUTOUT_MIN_LONG_SIDE}`);
  }
  return { problems, dims };
}

async function lintMashupManifestWithFiles(manifest, { repoRoot, sharpImpl = require('sharp') } = {}) {
  const structural = lintMashupManifest(manifest);
  const problems = [...structural.problems];
  const dimsByEntryId = {};
  for (const entry of Array.isArray(manifest?.entries) ? manifest.entries : []) {
    if (!entry?.entryId || !entry.file || !LAYER_SLOTS.includes(entry.slot)) continue;
    const background = entry.slot === 'background';
    const main = await inspectFile(resolveLayerPath(repoRoot, manifest.basePath, entry.file), { background, label: entry.entryId, sharpImpl });
    problems.push(...main.problems);
    if (main.dims) dimsByEntryId[entry.entryId] = main.dims;
    if (entry.slot === 'container' && entry.frontFile) {
      const front = await inspectFile(resolveLayerPath(repoRoot, manifest.basePath, entry.frontFile), { background: false, label: `${entry.entryId} front`, sharpImpl });
      problems.push(...front.problems);
      if (main.dims && front.dims && (main.dims.width !== front.dims.width || main.dims.height !== front.dims.height)) {
        problems.push(`${entry.entryId}: front layer must match the back layer size`);
      }
    }
  }
  return { ok: problems.length === 0, problems, dimsByEntryId };
}

function findMashupManifestFiles(repoRoot) {
  const root = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'mashup');
  const matches = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) walk(full);
      else if (item.isFile() && item.name === 'manifest.json') matches.push(full);
    }
  };
  walk(root);
  return matches.sort();
}

module.exports = {
  MASHUP_CATEGORY, LAYER_SLOTS, SLOT_ID_PREFIX, SIZE_CLASSES, POF_ORIGINAL, BLOCKED_LAYER_LICENSE_TYPES,
  CUTOUT_MIN_BYTES, CUTOUT_MAX_BYTES, BACKGROUND_MIN_BYTES, BACKGROUND_MAX_BYTES, CUTOUT_MIN_LONG_SIDE, BACKGROUND_MIN_WIDTH,
  collectLayerSourceProblems, collectLayerEntryProblems, lintMashupManifest, lintMashupManifestWithFiles, findMashupManifestFiles,
};
```

- [ ] **Step 5: Run it to see it pass**

Run: `node --test tests/picture/mashupLayerManifestLicense.test.mjs`
Expected: PASS (7 tests). If the noisy PNG for `ct-fx-01` lands outside 2–400 KB, change `noisyRows` (keep the asserted problems unchanged).

- [ ] **Step 6: Run the existing picture lint tests to check nothing regressed**

Run: `node --test tests/picture/*.test.mjs`
Expected: PASS, with the same counts as the baseline plus the 7 new tests.

- [ ] **Step 7: Commit**

```bash
git add scripts/lib/mashupLayerManifestLicense.cjs tests/fixtures/mashup/fixtureLayerManifest.mjs tests/picture/mashupLayerManifestLicense.test.mjs
git commit -m "feat(box-on-fire): add mashup layer manifest licence and file lint"
```

### Task 6: Lint and sync CLIs, npm scripts, empty generated module

**Files:**
- Create: `scripts/lintMashupLayerManifests.cjs`, `scripts/syncMashupLayerManifests.cjs`
- Create: `src/data/generatedMashupLayerManifests.js` (written by sync)
- Create: `public/assets/graphic-packs/mashup/README.md`
- Modify: `package.json` (2 scripts)
- Test: `tests/picture/mashupLayerCli.test.mjs`

**Interfaces:**
- Consumes: `lintMashupManifestWithFiles`, `findMashupManifestFiles` (Task 5).
- Produces: `npm run dlc:lint-mashup-layers` and `npm run dlc:sync-mashup-layers`. Both take `--repo-root <dir>`; sync also takes `--out <file>`. Generated module: `export const MASHUP_LAYER_MANIFESTS = [...]` with `width`/`height` injected into every entry. Zero manifests is OK (prints `OK (0 manifests)`, writes `[]`).

- [ ] **Step 1: Write the failing test**

```js
// tests/picture/mashupLayerCli.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const run = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('lint passes with zero mashup manifests', () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'pof-cli-'));
  const result = run('scripts/lintMashupLayerManifests.cjs', ['--repo-root', repoRoot]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\[lintMashupLayerManifests\] OK \(0 manifests\)/);
});

test('lint fails on an invalid manifest and sync refuses to write', () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'pof-cli-bad-'));
  const dir = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'mashup', 'bad');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ id: 'bad', category: 'picture', entries: [] }));
  const lint = run('scripts/lintMashupLayerManifests.cjs', ['--repo-root', repoRoot]);
  assert.equal(lint.status, 1);
  assert.match(lint.stderr, /unsupported category "picture"/);
  const out = path.join(repoRoot, 'out.js');
  const sync = run('scripts/syncMashupLayerManifests.cjs', ['--repo-root', repoRoot, '--out', out]);
  assert.equal(sync.status, 1);
  assert.match(sync.stderr, /Refusing to write/);
});

test('sync with zero manifests writes an empty export', async () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'pof-cli-empty-'));
  const out = path.join(repoRoot, 'generated.js');
  const sync = run('scripts/syncMashupLayerManifests.cjs', ['--repo-root', repoRoot, '--out', out]);
  assert.equal(sync.status, 0, sync.stderr);
  assert.match(readFileSync(out, 'utf8'), /Auto-generated by scripts\/syncMashupLayerManifests\.cjs/);
  const mod = await import(pathToFileURL(out).href);
  assert.deepEqual(mod.MASHUP_LAYER_MANIFESTS, []);
});

test('the committed generated module exists and exports an array', async () => {
  const mod = await import('../../src/data/generatedMashupLayerManifests.js');
  assert.ok(Array.isArray(mod.MASHUP_LAYER_MANIFESTS));
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/picture/mashupLayerCli.test.mjs`
Expected: FAIL (`Cannot find module .../scripts/lintMashupLayerManifests.cjs`, exit status 1 instead of 0).

- [ ] **Step 3: Implement the CLIs**

```js
#!/usr/bin/env node
// scripts/lintMashupLayerManifests.cjs
const fs = require('fs');
const path = require('path');
const { lintMashupManifestWithFiles, findMashupManifestFiles } = require('./lib/mashupLayerManifestLicense.cjs');

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? path.resolve(process.argv[index + 1]) : fallback;
}

async function lintFile(filePath, repoRoot) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    return { ok: false, problems: [`invalid JSON: ${error.message}`] };
  }
  return lintMashupManifestWithFiles(manifest, { repoRoot });
}

async function main() {
  const repoRoot = argValue('--repo-root', path.resolve(__dirname, '..'));
  const files = findMashupManifestFiles(repoRoot);
  let ok = true;
  for (const filePath of files) {
    const result = await lintFile(filePath, repoRoot);
    if (!result.ok) {
      ok = false;
      console.error(`[lintMashupLayerManifests] ${filePath}`);
      result.problems.forEach((problem) => console.error(`  - ${problem}`));
    } else {
      console.log(`[lintMashupLayerManifests] OK ${filePath}`);
    }
  }
  if (!ok) {
    console.error('[lintMashupLayerManifests] Validation failed.');
    process.exit(1);
  }
  console.log(`[lintMashupLayerManifests] OK (${files.length} manifests)`);
}

module.exports = { lintFile, main };
if (require.main === module) main();
```

```js
#!/usr/bin/env node
// scripts/syncMashupLayerManifests.cjs
const fs = require('fs');
const path = require('path');
const { lintMashupManifestWithFiles, findMashupManifestFiles } = require('./lib/mashupLayerManifestLicense.cjs');

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? path.resolve(process.argv[index + 1]) : fallback;
}

async function sync() {
  const repoRoot = argValue('--repo-root', path.resolve(__dirname, '..'));
  const outputFile = argValue('--out', path.join(repoRoot, 'src', 'data', 'generatedMashupLayerManifests.js'));
  const manifests = [];
  let failed = false;
  for (const filePath of findMashupManifestFiles(repoRoot)) {
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
      console.error(`[syncMashupLayerManifests] Failed to parse ${filePath}: ${error.message}`);
      failed = true;
      continue;
    }
    const result = await lintMashupManifestWithFiles(manifest, { repoRoot });
    if (!result.ok) {
      console.error(`[syncMashupLayerManifests] Invalid manifest ${filePath}:`);
      result.problems.forEach((problem) => console.error(`  - ${problem}`));
      failed = true;
      continue;
    }
    manifests.push({
      ...manifest,
      entries: manifest.entries.map((entry) => ({ ...entry, ...result.dimsByEntryId[entry.entryId] })),
    });
  }
  if (failed) {
    console.error('[syncMashupLayerManifests] Validation failed. Refusing to write a partial manifest.');
    process.exit(1);
  }
  manifests.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const header = '// Auto-generated by scripts/syncMashupLayerManifests.cjs\n'
    + '// Do not edit by hand. Edit manifest.json files in public/assets/graphic-packs/mashup/*/.\n\n';
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, `${header}export const MASHUP_LAYER_MANIFESTS = ${JSON.stringify(manifests, null, 2)};\n`, 'utf8');
  console.log(`[syncMashupLayerManifests] Wrote ${outputFile} (${manifests.length} manifests)`);
}

sync();
```

- [ ] **Step 4: Add npm scripts and the folder README**

In `package.json` `scripts`, directly after `"dlc:lint-picture-manifests"`, add:

```json
    "dlc:lint-mashup-layers": "node scripts/lintMashupLayerManifests.cjs",
    "dlc:sync-mashup-layers": "node scripts/syncMashupLayerManifests.cjs",
```

Create `public/assets/graphic-packs/mashup/README.md`:

```markdown
# Box on Fire mashup layer packs

One folder per pack: `manifest.json` plus `layers/`. Category must be `mashup-layers`.
Rules: docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md (added with the first pack) and
docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md.
After any change run `npm run dlc:lint-mashup-layers` then `npm run dlc:sync-mashup-layers`.
Free sources or POF-original art only. No CC BY-SA, no people, logos or characters.
```

- [ ] **Step 5: Generate the empty module and run the tests**

```bash
npm run dlc:sync-mashup-layers
npm run dlc:lint-mashup-layers
node --test tests/picture/mashupLayerCli.test.mjs
```

Expected: `[syncMashupLayerManifests] Wrote .../src/data/generatedMashupLayerManifests.js (0 manifests)`, `[lintMashupLayerManifests] OK (0 manifests)`, then PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add scripts/lintMashupLayerManifests.cjs scripts/syncMashupLayerManifests.cjs src/data/generatedMashupLayerManifests.js public/assets/graphic-packs/mashup/README.md package.json tests/picture/mashupLayerCli.test.mjs
git commit -m "feat(box-on-fire): add mashup layer lint and sync CLIs"
```

### Task 7: Settings credits read layer sources

**Files:**
- Modify: `scripts/lib/pictureManifestLicense.cjs` (`buildRequiredPictureCredits` loop)
- Modify: `src/data/pictureLicenseCredits.js` (same loop)
- Modify: `src/App.jsx` (Settings credits call near line 7169, plus one import)
- Test: `tests/picture/mashupLayerCredits.test.mjs`

**Interfaces:**
- Consumes: `MASHUP_LAYER_MANIFESTS` (Task 6).
- Produces: credits for any `entry.source` with `attributionRequired: true`, deduplicated with picture credits. Behaviour for `sourceMain` / `sourceImposter` is unchanged.

- [ ] **Step 1: Write the failing test**

```js
// tests/picture/mashupLayerCredits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { buildRequiredPictureCredits, buildSettingsCreditItems } from '../../src/data/pictureLicenseCredits.js';

const require = createRequire(import.meta.url);
const cjs = require('../../scripts/lib/pictureManifestLicense.cjs');

const layerManifest = {
  id: 'mashup-x', label: 'Box on Fire: core layers', category: 'mashup-layers', enabled: true,
  entries: [
    { entryId: 'hd-trumpet', slot: 'held', source: { attributionRequired: true, attributionText: 'Jane Doe, CC BY 4.0', license: 'CC BY 4.0', sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Trumpet.png' } },
    { entryId: 'hd-duck', slot: 'held', source: { attributionRequired: false, license: 'CC0' } },
  ],
};

test('both credit builders include layer source credits', () => {
  for (const build of [buildRequiredPictureCredits, cjs.buildRequiredPictureCredits]) {
    assert.deepEqual(build([layerManifest]), [{
      name: 'Jane Doe, CC BY 4.0',
      blurb: 'Box on Fire: core layers • CC BY 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Trumpet.png',
    }]);
  }
});

test('disabled layer packs give no credits and extras dedupe', () => {
  assert.deepEqual(buildRequiredPictureCredits([{ ...layerManifest, enabled: false }]), []);
  const items = buildSettingsCreditItems([layerManifest], [{ name: 'Jane Doe, CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Trumpet.png' }]);
  assert.equal(items.length, 1);
});

test('Settings passes the mashup layer manifests into the credits', () => {
  const app = readFileSync('src/App.jsx', 'utf8');
  assert.match(app, /import \{ MASHUP_LAYER_MANIFESTS \} from "\.\/data\/generatedMashupLayerManifests"/);
  assert.match(app, /buildSettingsCreditItems\(\s*\[\.\.\.PICTURE_DLC_MANIFESTS, \.\.\.MASHUP_LAYER_MANIFESTS\]/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/picture/mashupLayerCredits.test.mjs`
Expected: FAIL (`[]` does not deep-equal the expected credit; App source regex fails).

- [ ] **Step 3: Implement**

In both `scripts/lib/pictureManifestLicense.cjs` and `src/data/pictureLicenseCredits.js`, change the inner loop line:

```js
      for (const key of ['sourceMain', 'sourceImposter']) {
```

to:

```js
      for (const key of ['sourceMain', 'sourceImposter', 'source']) {
```

In `src/App.jsx`, next to the existing `PICTURE_DLC_MANIFESTS` import, add:

```js
import { MASHUP_LAYER_MANIFESTS } from "./data/generatedMashupLayerManifests";
```

At the Settings credits call (currently `buildSettingsCreditItems(PICTURE_DLC_MANIFESTS, [` near line 7169) change the first argument:

```js
buildSettingsCreditItems([...PICTURE_DLC_MANIFESTS, ...MASHUP_LAYER_MANIFESTS], [
```

- [ ] **Step 4: Run it to see it pass, then run the existing credits tests**

```bash
node --test tests/picture/mashupLayerCredits.test.mjs
node --test tests/picture/pictureLicenseCredits.test.mjs
```

Expected: PASS (3 tests), and the existing credits tests still PASS unchanged.

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/pictureManifestLicense.cjs src/data/pictureLicenseCredits.js src/App.jsx tests/picture/mashupLayerCredits.test.mjs
git commit -m "feat(box-on-fire): credit mashup layer sources in Settings"
```

### Task 8: Layer pool, availability gate, round type registration

**Files:**
- Create: `src/rounds/boxOnFire/layerPool.js`
- Create: `public/assets/images/round-types/boxonfire-logo.svg`
- Modify: `src/data/roundTypes.js`, `src/data/uiAssets.js`
- Test: `tests/rounds/boxOnFire/layerPool.test.mjs`

**Interfaces:**
- Consumes: `makeLayerHistoryId` (Task 3), `MASHUP_LAYER_MANIFESTS` (Task 6).
- Produces: `LAYER_SLOTS`, `MIN_LAYERS_FOR_LAUNCH`, `buildLayerPool(manifests, { adultMode }) => { background: Layer[], container: Layer[], subject: Layer[], headwear: Layer[], held: Layer[] }` where each `Layer` is the manifest entry plus `{ id: historyId, historyId, packId, src, frontSrc }` (`id` is what `pickPrompt` keys on), sorted by `entryId`; `isBoxOnFireAvailable(pool) => boolean`; `BOX_ON_FIRE_POOL` and `BOX_ON_FIRE_AVAILABLE` for the shipped manifests; `ROUND_TYPES.boxonfire`.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/layerPool.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import {
  buildLayerPool, isBoxOnFireAvailable, MIN_LAYERS_FOR_LAUNCH, BOX_ON_FIRE_AVAILABLE,
} from '../../../src/rounds/boxOnFire/layerPool.js';
import { ROUND_TYPES, PASS_THE_PHONE_ROUND_TYPES } from '../../../src/data/roundTypes.js';
import { MASHUP_LAYER_MANIFESTS } from '../../../src/data/generatedMashupLayerManifests.js';

test('pool groups by slot, resolves src and history ids, sorted', () => {
  const pool = buildLayerPool([buildFixtureManifest()]);
  assert.equal(pool.subject.length, 14);
  const first = pool.subject[0];
  assert.equal(first.entryId, 'sb-fx-01');
  assert.equal(first.src, '/assets/graphic-packs/mashup/mashup-fixture/layers/sb-fx-01.png');
  assert.match(first.id, /^box-layer:[0-9a-f]{8}$/);
  assert.equal(first.id, first.historyId);
  assert.equal(first.packId, 'mashup-fixture');
});

test('disabled packs, wrong categories, adult-only and duplicate ids are skipped', () => {
  const adult = buildFixtureManifest({ id: 'mashup-adult' });
  adult.entries = adult.entries.map((entry) => ({ ...entry, entryId: entry.entryId.replace('-fx-', '-ad-'), adultOnly: true }));
  const manifests = [buildFixtureManifest(), buildFixtureManifest({ id: 'mashup-off', enabled: false }), { ...buildFixtureManifest({ id: 'pic' }), category: 'picture' }, adult, buildFixtureManifest({ id: 'dupe' })];
  assert.equal(buildLayerPool(manifests).subject.length, 14);
  assert.equal(buildLayerPool(manifests, { adultMode: true }).subject.length, 28);
});

test('availability needs every slot minimum', () => {
  assert.deepEqual(MIN_LAYERS_FOR_LAUNCH, { background: 4, container: 6, subject: 12, headwear: 6, held: 6 });
  assert.equal(isBoxOnFireAvailable(buildLayerPool([buildFixtureManifest()])), true);
  assert.equal(isBoxOnFireAvailable(buildLayerPool([buildFixtureManifest({ subjects: 11 })])), false);
  assert.equal(isBoxOnFireAvailable(buildLayerPool([])), false);
});

test('boxonfire is registered and gated by shipped layers', () => {
  const roundType = ROUND_TYPES.boxonfire;
  assert.equal(roundType.name, 'Liar Liar, Box on Fire');
  assert.equal(roundType.tagline, 'Open your box. Tell the truth, or set it alight.');
  assert.equal(roundType.onlineOnly, false);
  assert.equal(roundType.logoSrc, '/assets/images/round-types/boxonfire-logo.svg');
  assert.equal(roundType.passThePhoneReady, BOX_ON_FIRE_AVAILABLE);
  assert.equal(BOX_ON_FIRE_AVAILABLE, isBoxOnFireAvailable(buildLayerPool(MASHUP_LAYER_MANIFESTS)));
  assert.equal(PASS_THE_PHONE_ROUND_TYPES.some((t) => t.id === 'boxonfire'), BOX_ON_FIRE_AVAILABLE);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/layerPool.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `layerPool.js`.

- [ ] **Step 3: Implement the pool**

```js
// src/rounds/boxOnFire/layerPool.js
import { makeLayerHistoryId } from './layerHistoryIds.js';
import { MASHUP_LAYER_MANIFESTS } from '../../data/generatedMashupLayerManifests.js';

export const LAYER_SLOTS = Object.freeze(['background', 'container', 'subject', 'headwear', 'held']);
export const MIN_LAYERS_FOR_LAUNCH = Object.freeze({ background: 4, container: 6, subject: 12, headwear: 6, held: 6 });

export function buildLayerPool(manifests = [], { adultMode = false } = {}) {
  const pool = Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, []]));
  const seen = new Set();
  for (const manifest of manifests || []) {
    if (!manifest || manifest.enabled === false || manifest.category !== 'mashup-layers') continue;
    const base = String(manifest.basePath || '').replace(/\/+$/, '');
    for (const entry of manifest.entries || []) {
      if (!entry?.entryId || !pool[entry.slot]) continue;
      if (entry.adultOnly && !adultMode) continue;
      if (seen.has(entry.entryId)) continue;
      seen.add(entry.entryId);
      const historyId = makeLayerHistoryId(entry.entryId);
      pool[entry.slot].push({
        ...entry,
        id: historyId,
        historyId,
        packId: manifest.id,
        src: `${base}/${entry.file}`,
        frontSrc: entry.frontFile ? `${base}/${entry.frontFile}` : null,
      });
    }
  }
  for (const slot of LAYER_SLOTS) pool[slot].sort((a, b) => a.entryId.localeCompare(b.entryId));
  return pool;
}

export function isBoxOnFireAvailable(pool) {
  return LAYER_SLOTS.every((slot) => (pool?.[slot]?.length || 0) >= MIN_LAYERS_FOR_LAUNCH[slot]);
}

export const BOX_ON_FIRE_POOL = buildLayerPool(MASHUP_LAYER_MANIFESTS);
export const BOX_ON_FIRE_AVAILABLE = isBoxOnFireAvailable(BOX_ON_FIRE_POOL);
```

- [ ] **Step 4: Register the round type, icon and logo**

In `src/data/roundTypes.js` add at the top:

```js
import { BOX_ON_FIRE_AVAILABLE } from '../rounds/boxOnFire/layerPool.js';
```

and add this entry after `grill` (before `sound`):

```js
  boxonfire: {
    id: 'boxonfire',
    name: 'Liar Liar, Box on Fire',
    tagline: 'Open your box. Tell the truth, or set it alight.',
    logoSrc: '/assets/images/round-types/boxonfire-logo.svg',
    passThePhoneReady: BOX_ON_FIRE_AVAILABLE,
    onlineOnly: false,
  },
```

In `src/data/uiAssets.js` `UI_GAME_MODE_ICON_BY_ID`, after `grill`, add:

```js
  boxonfire: '/assets/images/round-types/boxonfire-logo.svg',
```

Create `public/assets/images/round-types/boxonfire-logo.svg` (POF-original, hand-written, no external art):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="Liar Liar, Box on Fire">
  <path d="M128 18c18 30 46 40 40 78 16-10 20-28 18-40 26 26 34 64 14 92H56c-16-30-6-62 18-84-2 16 4 28 14 34-6-36 18-56 40-80z" fill="#ff7a00"/>
  <path d="M128 70c10 18 26 26 22 48 10-6 12-16 12-24 14 16 16 38 4 54H90c-10-18-4-38 10-50 0 10 4 16 10 20-2-22 8-34 18-48z" fill="#ffd400"/>
  <path d="M40 132l88-30 88 30-88 30z" fill="#f500c8"/>
  <path d="M40 132v74l88 32v-76z" fill="#b8008f"/>
  <path d="M216 132v74l-88 32v-76z" fill="#d6009f"/>
  <path d="M40 132l88 30 88-30" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
  <path d="M128 162v76" stroke="#fff" stroke-width="8"/>
  <text x="172" y="212" font-family="Arial Black, Arial, sans-serif" font-size="56" font-weight="900" fill="#fff" text-anchor="middle">?</text>
</svg>
```

- [ ] **Step 5: Run it to see it pass, then the whole suite**

```bash
node --test tests/rounds/boxOnFire/layerPool.test.mjs
npm test
```

Expected: PASS (4 tests). Full suite green. `BOX_ON_FIRE_AVAILABLE` is `false` in PR 1, so pass-the-phone round lists are unchanged.

- [ ] **Step 6: Commit**

```bash
git add src/rounds/boxOnFire/layerPool.js src/data/roundTypes.js src/data/uiAssets.js public/assets/images/round-types/boxonfire-logo.svg tests/rounds/boxOnFire/layerPool.test.mjs
git commit -m "feat(box-on-fire): register round type behind a layer availability gate"
```

### Task 9: Compose one box (fit, clash, extras, tint, render data)

**Files:**
- Create: `src/rounds/boxOnFire/mashupGenerator.js` (first half)
- Test: `tests/rounds/boxOnFire/composeBox.test.mjs`

**Interfaces:**
- Consumes: `pickPrompt` (`src/prompts/promptPicker.js`), `rngChance`, `rngInt` (Task 2), `buildBoxTruth`, `buildBoxCaption` (Task 4), pool layers (Task 8).
- Produces: `TINTS` (6 × `{ id, label, filter }`), `EXTRA_CHANCE = 0.7`, `TINT_CHANCE = 0.35`, `COMBO_SLOTS`, `layersClash(a, b)`, `containerFits(container, subject)`, `comboHasClash(combo)`, `absurdityScore(combo)`, `sharedLayerCount(a, b)`, `composeBox({ pool, rng, history, currentGameIndex, usedSubjectIds }) => combo`, `toBox(combo) => Box`.
- `combo` = `{ background, container, subject, headwear|null, held|null, tint|null }` (pool layers).
- `Box` = `{ empty: false, layers: { background, container, subject, headwear, held } (entryIds or null), tint (id|null), truth, caption, altText, layerHistoryIds: string[], render: { background, container, subject, headwear, held, tintFilter } }`. `render.<slot>` = `{ entryId, src, frontSrc, width, height, anchors?, seat?, grip?, scale?, heightFrac?, widthFrac? }` or `null`.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/composeBox.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import {
  TINTS, layersClash, containerFits, composeBox, toBox, absurdityScore, sharedLayerCount, comboHasClash,
} from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);

test('six tints with CSS filters', () => {
  assert.deepEqual(TINTS.map((t) => t.id), ['purple', 'golden', 'neon-green', 'pink', 'blue', 'silver']);
  assert.ok(TINTS.every((t) => typeof t.filter === 'string' && t.filter.length > 0));
});

test('clash and fit helpers', () => {
  assert.equal(layersClash({ tags: ['animal'], incompatibleTags: ['hot'] }, { tags: ['hot'], incompatibleTags: [] }), true);
  assert.equal(layersClash({ tags: ['hot'] }, { tags: [], incompatibleTags: ['hot'] }), true);
  assert.equal(layersClash({ tags: [] }, { tags: [] }), false);
  assert.equal(containerFits({ holds: ['small'] }, { sizeClass: 'large' }), false);
  assert.equal(containerFits({ holds: ['small', 'large'] }, { sizeClass: 'large' }), true);
});

test('composeBox is deterministic and always has at least one extra', () => {
  for (let seed = 1; seed <= 500; seed += 1) {
    const a = composeBox({ pool, rng: createSeededRng(seed) });
    const b = composeBox({ pool, rng: createSeededRng(seed) });
    assert.deepEqual(a, b);
    assert.ok(a.headwear || a.held, `seed ${seed} has no extra`);
    assert.equal(comboHasClash(a), false, `seed ${seed} clashes`);
  }
});

test('animals never land in the hot container across 10,000 draws', () => {
  const rng = createSeededRng(99);
  for (let i = 0; i < 10000; i += 1) {
    const combo = composeBox({ pool, rng });
    if (combo.subject.tags.includes('animal')) assert.notEqual(combo.container.entryId, 'ct-fx-01');
  }
});

test('usedSubjectIds are avoided while fresh subjects remain', () => {
  const used = new Set(pool.subject.slice(0, 13).map((s) => s.entryId));
  const combo = composeBox({ pool, rng: createSeededRng(5), usedSubjectIds: used });
  assert.equal(combo.subject.entryId, 'sb-fx-14');
});

test('tint and extras rates are roughly as specified', () => {
  const rng = createSeededRng(2026);
  let tinted = 0; let both = 0;
  const n = 4000;
  for (let i = 0; i < n; i += 1) {
    const combo = composeBox({ pool, rng });
    if (combo.tint) tinted += 1;
    if (combo.headwear && combo.held) both += 1;
  }
  assert.ok(Math.abs(tinted / n - 0.35) < 0.04, `tint rate ${tinted / n}`);
  assert.ok(Math.abs(both / n - 0.49) < 0.05, `both-extras rate ${both / n}`);
});

test('toBox builds caption, ids and render data', () => {
  const combo = composeBox({ pool, rng: createSeededRng(11) });
  const box = toBox(combo);
  assert.equal(box.empty, false);
  assert.equal(box.layers.subject, combo.subject.entryId);
  assert.match(box.caption, /^[A-Z].*\.$/);
  assert.equal(box.altText, box.caption);
  assert.ok(box.layerHistoryIds.every((id) => /^box-layer:[0-9a-f]{8}$/.test(id)));
  assert.equal(box.layerHistoryIds.length, [combo.headwear, combo.held].filter(Boolean).length + 3);
  assert.equal(box.render.subject.src, combo.subject.src);
  assert.deepEqual(box.render.subject.anchors, combo.subject.anchors);
  assert.equal(box.render.tintFilter, combo.tint ? combo.tint.filter : null);
  assert.deepEqual(JSON.parse(JSON.stringify(box)), box, 'box must be JSON-safe for the server');
});

test('absurdity and shared-layer helpers', () => {
  const base = { background: { entryId: 'bg', normality: 3 }, container: { entryId: 'ct', normality: 3 }, subject: { entryId: 'sb', normality: 3 }, headwear: null, held: { entryId: 'hd', normality: 3 }, tint: null };
  assert.equal(absurdityScore(base), 1);
  assert.equal(absurdityScore({ ...base, tint: TINTS[0], subject: { entryId: 'sb', normality: 0 } }), 3);
  assert.equal(sharedLayerCount(base, { ...base, subject: { entryId: 'other' } }), 3);
  assert.equal(sharedLayerCount(base, { background: { entryId: 'x' }, container: { entryId: 'y' }, subject: { entryId: 'z' }, headwear: null, held: null }), 0);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/composeBox.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `mashupGenerator.js`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/mashupGenerator.js
import { pickPrompt } from '../../prompts/promptPicker.js';
import { rngChance, rngInt } from './seededRng.js';
import { buildBoxTruth, buildBoxCaption } from './mashupCaption.js';

export const TINTS = Object.freeze([
  { id: 'purple', label: 'purple', filter: 'hue-rotate(260deg) saturate(1.4)' },
  { id: 'golden', label: 'golden', filter: 'sepia(1) saturate(3) hue-rotate(5deg) brightness(1.05)' },
  { id: 'neon-green', label: 'neon green', filter: 'hue-rotate(90deg) saturate(2.2) brightness(1.1)' },
  { id: 'pink', label: 'pink', filter: 'hue-rotate(300deg) saturate(1.6) brightness(1.08)' },
  { id: 'blue', label: 'blue', filter: 'hue-rotate(190deg) saturate(1.5)' },
  { id: 'silver', label: 'silver', filter: 'grayscale(1) brightness(1.25) contrast(1.1)' },
]);
export const EXTRA_CHANCE = 0.7;
export const TINT_CHANCE = 0.35;
export const COMBO_SLOTS = Object.freeze(['background', 'container', 'subject', 'headwear', 'held']);

export function layersClash(a, b) {
  if (!a || !b) return false;
  const aTags = a.tags || [];
  const bTags = b.tags || [];
  return (a.incompatibleTags || []).some((tag) => bTags.includes(tag))
    || (b.incompatibleTags || []).some((tag) => aTags.includes(tag));
}

export function containerFits(container, subject) {
  return Boolean(container && subject && (container.holds || []).includes(subject.sizeClass));
}

function clashesWithAny(layer, others) {
  return others.some((other) => layersClash(layer, other));
}

export function comboHasClash(combo) {
  const layers = COMBO_SLOTS.map((slot) => combo[slot]).filter(Boolean);
  for (let i = 0; i < layers.length; i += 1) {
    for (let j = i + 1; j < layers.length; j += 1) {
      if (layersClash(layers[i], layers[j])) return true;
    }
  }
  return false;
}

export function absurdityScore(combo) {
  let score = (combo.headwear ? 1 : 0) + (combo.held ? 1 : 0) + (combo.tint ? 1 : 0);
  for (const slot of ['subject', 'container', 'background']) {
    if (combo[slot] && Number(combo[slot].normality) <= 1) score += 1;
  }
  return score;
}

export function sharedLayerCount(a, b) {
  return COMBO_SLOTS.filter((slot) => a?.[slot] && b?.[slot] && a[slot].entryId === b[slot].entryId).length;
}

export function composeBox({ pool, rng, history = {}, currentGameIndex = 1, usedSubjectIds = new Set() }) {
  const pick = (candidates, fallback) => pickPrompt({
    pool: candidates.length ? candidates : fallback, history, currentGameIndex, rng,
  });
  const subject = pick(pool.subject.filter((s) => !usedSubjectIds.has(s.entryId)), pool.subject);
  const fitting = pool.container.filter((c) => containerFits(c, subject));
  const container = pick(fitting.filter((c) => !layersClash(c, subject)), fitting.length ? fitting : pool.container);
  const background = pick(pool.background.filter((b) => !clashesWithAny(b, [subject, container])), pool.background);
  let wantHeadwear = rngChance(rng, EXTRA_CHANCE) && pool.headwear.length > 0;
  let wantHeld = rngChance(rng, EXTRA_CHANCE) && pool.held.length > 0;
  if (!wantHeadwear && !wantHeld) {
    if (pool.headwear.length && (rngChance(rng, 0.5) || !pool.held.length)) wantHeadwear = true;
    else wantHeld = true;
  }
  const base = [subject, container, background];
  const headwear = wantHeadwear ? pick(pool.headwear.filter((h) => !clashesWithAny(h, base)), pool.headwear) : null;
  const held = wantHeld
    ? pick(pool.held.filter((h) => !clashesWithAny(h, headwear ? [...base, headwear] : base)), pool.held)
    : null;
  const tint = subject.tintable && rngChance(rng, TINT_CHANCE) ? TINTS[rngInt(rng, TINTS.length)] : null;
  return { background, container, subject, headwear, held, tint };
}

function renderLayer(layer) {
  if (!layer) return null;
  const { entryId, src, frontSrc = null, width, height, anchors, seat, grip, scale, heightFrac, widthFrac } = layer;
  return JSON.parse(JSON.stringify({ entryId, src, frontSrc, width, height, anchors, seat, grip, scale, heightFrac, widthFrac }));
}

export function toBox(combo) {
  const truth = buildBoxTruth(combo);
  const caption = buildBoxCaption(truth);
  return {
    empty: false,
    layers: Object.fromEntries(COMBO_SLOTS.map((slot) => [slot, combo[slot]?.entryId ?? null])),
    tint: combo.tint?.id ?? null,
    truth,
    caption,
    altText: caption,
    layerHistoryIds: COMBO_SLOTS.map((slot) => combo[slot]).filter(Boolean).map((layer) => layer.historyId),
    render: {
      ...Object.fromEntries(COMBO_SLOTS.map((slot) => [slot, renderLayer(combo[slot])])),
      tintFilter: combo.tint?.filter ?? null,
    },
  };
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/composeBox.test.mjs`
Expected: PASS (8 tests). The both-extras rate is 0.7 × 0.7 = 0.49.

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/mashupGenerator.js tests/rounds/boxOnFire/composeBox.test.mjs
git commit -m "feat(box-on-fire): compose one mashup box with fit, clash and tint rules"
```

### Task 10: Generate a whole round of boxes, fallback scan, simulation

**Files:**
- Modify: `src/rounds/boxOnFire/mashupGenerator.js` (second half)
- Test: `tests/rounds/boxOnFire/generateBoxes.test.mjs`, `tests/rounds/boxOnFire/simulation.test.mjs`

**Interfaces:**
- Produces: `MAX_COMBO_ATTEMPTS = 50`, `ABSURDITY_FLOOR = 2`, `ABSURDITY_STRICT_ATTEMPTS = 40`, `MAX_SHARED_LAYERS = 1`, `scanFallbackCombo({ pool, usedSubjectIds, priorCombos }) => combo`, `generateBoxes({ layers, playerIds, liarIds, history, currentGameIndex, rng }) => { [playerId]: Box | { empty: true } }`. Throws only when a required slot is empty (callers gate on `isBoxOnFireAvailable`). Layers used earlier in the round are marked seen at `currentGameIndex` in a working copy of `history`, so the never-repeat picker spreads variety within the round; the caller's `history` object is not mutated.

- [ ] **Step 1: Write the failing tests**

```js
// tests/rounds/boxOnFire/generateBoxes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes, scanFallbackCombo, absurdityScore, sharedLayerCount } from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

test('liars get empty boxes, everyone else a unique-subject box', () => {
  const boxes = generateBoxes({ layers: pool, playerIds: ids(12), liarIds: ['p3', 'p9'], rng: createSeededRng(1) });
  assert.deepEqual(boxes.p3, { empty: true });
  assert.deepEqual(boxes.p9, { empty: true });
  const subjects = Object.values(boxes).filter((b) => !b.empty).map((b) => b.layers.subject);
  assert.equal(subjects.length, 10);
  assert.equal(new Set(subjects).size, 10);
});

test('same seed, same boxes; history is not mutated', () => {
  const history = { 'box-layer:00000000': { gameIndex: 1, seenAt: 1 } };
  const snapshot = JSON.stringify(history);
  const a = generateBoxes({ layers: pool, playerIds: ids(6), liarIds: ['p2'], history, currentGameIndex: 3, rng: createSeededRng(77) });
  const b = generateBoxes({ layers: pool, playerIds: ids(6), liarIds: ['p2'], history, currentGameIndex: 3, rng: createSeededRng(77) });
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(history), snapshot);
});

test('blocked layers are skipped while alternatives remain (never-repeat)', () => {
  const keep = new Set(['sb-fx-02', 'sb-fx-04']);
  const history = {};
  for (const subject of pool.subject) if (!keep.has(subject.entryId)) history[subject.id] = { gameIndex: 4, seenAt: 1 };
  const boxes = generateBoxes({ layers: pool, playerIds: ['a', 'b', 'c'], liarIds: ['c'], history, currentGameIndex: 5, rng: createSeededRng(3) });
  assert.deepEqual(new Set([boxes.a.layers.subject, boxes.b.layers.subject]), keep);
});

test('when every subject is blocked the oldest is used', () => {
  const history = {};
  pool.subject.forEach((subject, index) => { history[subject.id] = { gameIndex: 4, seenAt: subject.entryId === 'sb-fx-07' ? 1 : 100 + index }; });
  const boxes = generateBoxes({ layers: pool, playerIds: ['a', 'b', 'c'], liarIds: ['b', 'c'], history, currentGameIndex: 5, rng: createSeededRng(8) });
  assert.equal(boxes.a.layers.subject, 'sb-fx-07');
});

test('absurdity floor holds for dull layers', () => {
  const dull = buildFixtureManifest();
  dull.entries = dull.entries.map((entry) => ({ ...entry, normality: 3 }));
  const dullPool = buildLayerPool([dull]);
  for (let seed = 1; seed <= 200; seed += 1) {
    const boxes = generateBoxes({ layers: dullPool, playerIds: ids(4), liarIds: ['p4'], rng: createSeededRng(seed) });
    for (const box of Object.values(boxes).filter((b) => !b.empty)) {
      const extras = (box.layers.headwear ? 1 : 0) + (box.layers.held ? 1 : 0) + (box.tint ? 1 : 0);
      assert.ok(extras >= 2, `seed ${seed}: dull box with score ${extras}`);
    }
  }
});

test('scanFallbackCombo prefers unused subjects and low overlap, never throws', () => {
  const prior = [{ background: pool.background[0], container: pool.container[1], subject: pool.subject[0], headwear: pool.headwear[0], held: null, tint: null }];
  const combo = scanFallbackCombo({ pool, usedSubjectIds: new Set(['sb-fx-01']), priorCombos: prior });
  assert.notEqual(combo.subject.entryId, 'sb-fx-01');
  assert.ok(sharedLayerCount(prior[0], combo) <= 1);
  assert.ok(combo.headwear || combo.held);
  const tiny = buildLayerPool([buildFixtureManifest({ subjects: 1, containers: 1, headwear: 1, held: 1, backgrounds: 1 })]);
  assert.doesNotThrow(() => scanFallbackCombo({ pool: tiny, usedSubjectIds: new Set(['sb-fx-01']), priorCombos: prior }));
  assert.ok(absurdityScore(combo) >= 1);
});

test('an empty required slot is a programmer error', () => {
  const broken = { ...pool, background: [] };
  assert.throws(() => generateBoxes({ layers: broken, playerIds: ids(3), liarIds: ['p1'], rng: createSeededRng(1) }), /no background layers/);
});
```

```js
// tests/rounds/boxOnFire/simulation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool, LAYER_SLOTS } from '../../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes, sharedLayerCount, comboHasClash } from '../../../src/rounds/boxOnFire/mashupGenerator.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const byEntryId = new Map(LAYER_SLOTS.flatMap((slot) => pool[slot].map((layer) => [layer.entryId, layer])));
const asCombo = (box) => Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, box.layers[slot] ? byEntryId.get(box.layers[slot]) : null]));

function simulate(playerCount, games) {
  const playerIds = Array.from({ length: playerCount }, (_, i) => `p${i + 1}`);
  const history = {};
  const used = new Set();
  let pairs = 0; let overlapping = 0;
  for (let game = 1; game <= games; game += 1) {
    const rng = createSeededRng(game * 7919);
    const boxes = Object.values(generateBoxes({ layers: pool, playerIds, liarIds: ['p1'], history, currentGameIndex: game, rng })).filter((b) => !b.empty);
    const subjects = boxes.map((b) => b.layers.subject);
    assert.equal(new Set(subjects).size, subjects.length, `game ${game}: repeated subject`);
    boxes.forEach((box, i) => {
      assert.equal(comboHasClash(asCombo(box)), false, `game ${game}: clash`);
      for (const id of Object.values(box.layers).filter(Boolean)) used.add(id);
      for (let j = i + 1; j < boxes.length; j += 1) {
        pairs += 1;
        if (sharedLayerCount(asCombo(box), asCombo(boxes[j])) > 1) overlapping += 1;
      }
      box.layerHistoryIds.forEach((id, k) => { history[id] = { gameIndex: game, seenAt: game * 100 + k }; });
    });
  }
  return { coverage: used.size / byEntryId.size, overlapRate: overlapping / pairs };
}

test('6-player games over 200 games: full coverage, no overlapping pairs', () => {
  const { coverage, overlapRate } = simulate(6, 200);
  assert.equal(coverage, 1);
  assert.equal(overlapRate, 0);
});

test('12-player games over 200 games: full coverage, overlap under 5%', () => {
  const { coverage, overlapRate } = simulate(12, 200);
  console.log(`[box-on-fire simulation] 12 players overlap rate ${(overlapRate * 100).toFixed(2)}%`);
  assert.equal(coverage, 1);
  assert.ok(overlapRate < 0.05, `overlap rate ${overlapRate}`);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test tests/rounds/boxOnFire/generateBoxes.test.mjs tests/rounds/boxOnFire/simulation.test.mjs`
Expected: FAIL with `SyntaxError: The requested module ... does not provide an export named 'generateBoxes'`.

- [ ] **Step 3: Implement (append to `mashupGenerator.js`)**

```js
export const MAX_COMBO_ATTEMPTS = 50;
export const ABSURDITY_FLOOR = 2;
export const ABSURDITY_STRICT_ATTEMPTS = 40;
export const MAX_SHARED_LAYERS = 1;

function assertPool(pool) {
  for (const slot of ['background', 'container', 'subject']) {
    if (!pool?.[slot]?.length) throw new Error(`box-on-fire: layer pool has no ${slot} layers`);
  }
  if (!pool.headwear?.length && !pool.held?.length) throw new Error('box-on-fire: layer pool has no headwear or held layers');
}

export function scanFallbackCombo({ pool, usedSubjectIds = new Set(), priorCombos = [] }) {
  const fresh = pool.subject.filter((s) => !usedSubjectIds.has(s.entryId));
  const subjects = fresh.length ? fresh : pool.subject;
  const extras = [
    ...pool.headwear.map((headwear) => ({ headwear, held: null })),
    ...pool.held.map((held) => ({ headwear: null, held })),
  ];
  let loose = null;
  for (const subject of subjects) {
    for (const container of pool.container.filter((c) => containerFits(c, subject) && !layersClash(c, subject))) {
      for (const background of pool.background) {
        if (clashesWithAny(background, [subject, container])) continue;
        for (const extra of extras) {
          const combo = { background, container, subject, ...extra, tint: null };
          if (comboHasClash(combo)) continue;
          if (!loose) loose = combo;
          if (priorCombos.every((prior) => sharedLayerCount(prior, combo) <= MAX_SHARED_LAYERS)) return combo;
        }
      }
    }
  }
  if (loose) return loose;
  return {
    background: pool.background[0], container: pool.container[0], subject: subjects[0],
    headwear: pool.headwear[0] || null, held: pool.headwear[0] ? null : pool.held[0] || null, tint: null,
  };
}

export function generateBoxes({ layers, playerIds = [], liarIds = [], history = {}, currentGameIndex = 1, rng }) {
  assertPool(layers);
  const liarSet = new Set(liarIds);
  const working = { ...history };
  const usedSubjectIds = new Set();
  const combos = [];
  const boxesByPlayerId = {};
  let seq = 0;
  for (const playerId of playerIds) {
    if (liarSet.has(playerId)) {
      boxesByPlayerId[playerId] = { empty: true };
      continue;
    }
    let chosen = null;
    for (let attempt = 0; attempt < MAX_COMBO_ATTEMPTS && !chosen; attempt += 1) {
      const combo = composeBox({ pool: layers, rng, history: working, currentGameIndex, usedSubjectIds });
      if (usedSubjectIds.has(combo.subject.entryId)) continue;
      if (comboHasClash(combo)) continue;
      if (combos.some((prior) => sharedLayerCount(prior, combo) > MAX_SHARED_LAYERS)) continue;
      if (attempt < ABSURDITY_STRICT_ATTEMPTS && absurdityScore(combo) < ABSURDITY_FLOOR) continue;
      chosen = combo;
    }
    if (!chosen) chosen = scanFallbackCombo({ pool: layers, usedSubjectIds, priorCombos: combos });
    combos.push(chosen);
    usedSubjectIds.add(chosen.subject.entryId);
    for (const slot of COMBO_SLOTS) {
      if (!chosen[slot]) continue;
      seq += 1;
      working[chosen[slot].historyId] = { gameIndex: currentGameIndex, seenAt: seq };
    }
    boxesByPlayerId[playerId] = toBox(chosen);
  }
  return boxesByPlayerId;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `node --test tests/rounds/boxOnFire/generateBoxes.test.mjs tests/rounds/boxOnFire/simulation.test.mjs`
Expected: PASS (7 + 2 tests) and a log line like `[box-on-fire simulation] 12 players overlap rate 0.xx%`. If the 12-player overlap is 5% or more, that is a real finding: pass `priorCombos` into `composeBox` and prefer candidates that keep `sharedLayerCount <= 1` with every earlier box, then re-run. Do not loosen the threshold without Jubba's review.

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/mashupGenerator.js tests/rounds/boxOnFire/generateBoxes.test.mjs tests/rounds/boxOnFire/simulation.test.mjs
git commit -m "feat(box-on-fire): generate a round of unique boxes with never-repeat layers"
```

### Task 11: Liar count, assignment, declare order

**Files:**
- Create: `src/rounds/boxOnFire/pickBoxLiarCount.js`
- Test: `tests/rounds/boxOnFire/liarCount.test.mjs`

**Interfaces:**
- Produces: `TWO_LIAR_MIN_PLAYERS = 7`, `TWO_LIAR_CHANCE = 0.4`, `maxLiarsFor(playerCount)`, `pickBoxLiarCount({ playerCount, hostLiarCount, rng })`, `getLiarCountHint({ playerCount, hostLiarCount }) => 'one' | 'maybe-two' | 'host-set'`, `assignBoxLiars({ playerIds, liarCount, rng }) => string[]`, `makeDeclareOrder({ playerIds, rng }) => string[]`.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/liarCount.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../../../src/rounds/boxOnFire/seededRng.js';
import {
  pickBoxLiarCount, getLiarCountHint, assignBoxLiars, makeDeclareOrder, maxLiarsFor,
} from '../../../src/rounds/boxOnFire/pickBoxLiarCount.js';

test('3-6 players always get one liar', () => {
  const rng = createSeededRng(1);
  for (let n = 3; n <= 6; n += 1) {
    for (let i = 0; i < 1000; i += 1) assert.equal(pickBoxLiarCount({ playerCount: n, rng }), 1);
  }
});

test('7-12 players get two liars about 40% of the time', () => {
  const rng = createSeededRng(2);
  for (let n = 7; n <= 12; n += 1) {
    let twos = 0;
    for (let i = 0; i < 4000; i += 1) {
      const count = pickBoxLiarCount({ playerCount: n, rng });
      assert.ok(count === 1 || count === 2);
      if (count === 2) twos += 1;
    }
    assert.ok(Math.abs(twos / 4000 - 0.4) < 0.03, `${n} players: ${twos / 4000}`);
  }
});

test('host liar count of 2+ wins and is clamped to floor(n/2)', () => {
  const rng = createSeededRng(3);
  assert.equal(pickBoxLiarCount({ playerCount: 8, hostLiarCount: 3, rng }), 3);
  assert.equal(pickBoxLiarCount({ playerCount: 6, hostLiarCount: 9, rng }), 3);
  assert.equal(pickBoxLiarCount({ playerCount: 3, hostLiarCount: 2, rng }), 1);
  assert.equal(maxLiarsFor(12), 6);
});

test('hint keeps the count secret in big lobbies', () => {
  assert.equal(getLiarCountHint({ playerCount: 5 }), 'one');
  assert.equal(getLiarCountHint({ playerCount: 7 }), 'maybe-two');
  assert.equal(getLiarCountHint({ playerCount: 12, hostLiarCount: 1 }), 'maybe-two');
  assert.equal(getLiarCountHint({ playerCount: 8, hostLiarCount: 2 }), 'host-set');
});

test('assignment and declare order are seeded permutations', () => {
  const playerIds = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const liars = assignBoxLiars({ playerIds, liarCount: 2, rng: createSeededRng(9) });
  assert.deepEqual(liars, assignBoxLiars({ playerIds, liarCount: 2, rng: createSeededRng(9) }));
  assert.equal(new Set(liars).size, 2);
  const order = makeDeclareOrder({ playerIds, rng: createSeededRng(9) });
  assert.deepEqual([...order].sort(), playerIds);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/liarCount.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/pickBoxLiarCount.js
import { rngChance, rngShuffle } from './seededRng.js';

export const TWO_LIAR_MIN_PLAYERS = 7;
export const TWO_LIAR_CHANCE = 0.4;

const hostCount = (value) => Math.max(1, Math.floor(Number(value) || 1));

export function maxLiarsFor(playerCount) {
  return Math.max(1, Math.floor(Number(playerCount) / 2));
}

export function pickBoxLiarCount({ playerCount, hostLiarCount = 1, rng }) {
  const max = maxLiarsFor(playerCount);
  const host = hostCount(hostLiarCount);
  if (host >= 2) return Math.min(host, max);
  if (playerCount >= TWO_LIAR_MIN_PLAYERS && rngChance(rng, TWO_LIAR_CHANCE)) return Math.min(2, max);
  return 1;
}

export function getLiarCountHint({ playerCount, hostLiarCount = 1 }) {
  if (hostCount(hostLiarCount) >= 2) return 'host-set';
  return playerCount >= TWO_LIAR_MIN_PLAYERS ? 'maybe-two' : 'one';
}

export function assignBoxLiars({ playerIds, liarCount, rng }) {
  return rngShuffle(rng, playerIds).slice(0, liarCount);
}

export function makeDeclareOrder({ playerIds, rng }) {
  return rngShuffle(rng, playerIds);
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/liarCount.test.mjs`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/pickBoxLiarCount.js tests/rounds/boxOnFire/liarCount.test.mjs
git commit -m "feat(box-on-fire): add secret 1-2 liar count, assignment and declare order"
```

### Task 12: Shared round builder and device history recording

**Files:**
- Create: `src/rounds/boxOnFire/buildBoxOnFireRound.js`, `src/rounds/boxOnFire/recordBoxHistory.js`
- Test: `tests/rounds/boxOnFire/buildRound.test.mjs`

**Interfaces:**
- Consumes: Tasks 2–4 and 8–11.
- Produces: `buildBoxOnFireRound({ players, roundNumber, seed, pool, history, currentGameIndex, hostLiarCount }) => RoundCore | null` (null if under 3 players or pool unavailable). `RoundCore` has the same fields `buildLocalRound` returns today (`roundNumber, roundTypeId, roundTypeName, roundTypeTagline, categoryId, categoryLabel, categoryEmoji, promptKey, hint, commonPrompt, imposterPrompt, aiPrompt, mediaPreviewLabel, mediaPackId, isAdultPrompt, bannedWords, mode, imposterIds, mediaByPlayerId, promptsByPlayerId`) plus `boxSeed, boxesByPlayerId, declareOrder, liarCountHint, layerHistoryIds`. Callers add `chooserId`, `leaderId`, `grillData` (and `id`, `phase` and so on on the server).
- Produces: `recordBoxHistory(historyStore, { promptKey, layerHistoryIds }) => string[]` (ids recorded).

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/buildRound.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { buildBoxOnFireRound } from '../../../src/rounds/boxOnFire/buildBoxOnFireRound.js';
import { recordBoxHistory } from '../../../src/rounds/boxOnFire/recordBoxHistory.js';
import { createPromptHistoryStore } from '../../../src/prompts/promptHistoryStore.js';
import { EMPTY_BOX_PROMPT } from '../../../src/rounds/boxOnFire/boxOnFireCopy.js';

const pool = buildLayerPool([buildFixtureManifest()]);
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));

test('builds a complete deterministic round', () => {
  const a = buildBoxOnFireRound({ players: players(5), roundNumber: 2, seed: 1234, pool });
  const b = buildBoxOnFireRound({ players: players(5), roundNumber: 2, seed: 1234, pool });
  assert.deepEqual(a, b);
  assert.equal(a.roundTypeId, 'boxonfire');
  assert.equal(a.roundTypeName, 'Liar Liar, Box on Fire');
  assert.equal(a.categoryId, 'global');
  assert.equal(a.boxSeed, 1234);
  assert.equal(a.imposterIds.length, 1);
  assert.equal(a.liarCountHint, 'one');
  assert.match(a.promptKey, /^boxonfire:[0-9a-f]{8}$/);
  assert.equal(a.declareOrder.length, 5);
  for (const player of players(5)) {
    const box = a.boxesByPlayerId[player.id];
    const isLiar = a.imposterIds.includes(player.id);
    assert.equal(box.empty, isLiar);
    assert.equal(a.promptsByPlayerId[player.id], isLiar ? EMPTY_BOX_PROMPT : box.caption);
  }
  assert.ok(a.layerHistoryIds.length >= 4 * 4);
  assert.deepEqual(a.mediaByPlayerId, {});
});

test('returns null below 3 players or with an unavailable pool', () => {
  assert.equal(buildBoxOnFireRound({ players: players(2), seed: 1, pool }), null);
  assert.equal(buildBoxOnFireRound({ players: players(4), seed: 1, pool: buildLayerPool([]) }), null);
});

test('big lobbies use the secret hint; host override is honoured', () => {
  const round = buildBoxOnFireRound({ players: players(9), seed: 5, pool });
  assert.equal(round.liarCountHint, 'maybe-two');
  assert.ok([1, 2].includes(round.imposterIds.length));
  const hosted = buildBoxOnFireRound({ players: players(9), seed: 5, pool, hostLiarCount: 3 });
  assert.equal(hosted.imposterIds.length, 3);
  assert.equal(hosted.liarCountHint, 'host-set');
});

test('recordBoxHistory records only the round key and layer ids', () => {
  const store = createPromptHistoryStore({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
  store.beginGame();
  const round = buildBoxOnFireRound({ players: players(4), seed: 42, pool });
  const recorded = recordBoxHistory(store, round);
  const keys = Object.keys(store.getHistoryMap());
  assert.deepEqual(keys.sort(), recorded.sort());
  assert.ok(keys.every((id) => id === round.promptKey || id.startsWith('box-layer:')));
  assert.equal(keys.length, round.layerHistoryIds.length + 1);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/buildRound.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/buildBoxOnFireRound.js
import { createSeededRng } from './seededRng.js';
import { isBoxOnFireAvailable } from './layerPool.js';
import { generateBoxes } from './mashupGenerator.js';
import { pickBoxLiarCount, assignBoxLiars, makeDeclareOrder, getLiarCountHint } from './pickBoxLiarCount.js';
import { makeBoxRoundKey, collectBoxLayerHistoryIds } from './layerHistoryIds.js';
import { BOX_ON_FIRE_ID, BOX_ON_FIRE_NAME, BOX_ON_FIRE_TAGLINE, EMPTY_BOX_PROMPT } from './boxOnFireCopy.js';

export const BOX_ON_FIRE_MIN_PLAYERS = 3;

export function buildBoxOnFireRound({
  players = [], roundNumber = 1, seed, pool, history = {}, currentGameIndex = 1, hostLiarCount = 1,
}) {
  const playerIds = players.map((player) => player.id);
  if (playerIds.length < BOX_ON_FIRE_MIN_PLAYERS || !isBoxOnFireAvailable(pool)) return null;
  const boxSeed = Number(seed) >>> 0;
  const rng = createSeededRng(boxSeed);
  const liarCount = pickBoxLiarCount({ playerCount: playerIds.length, hostLiarCount, rng });
  const imposterIds = assignBoxLiars({ playerIds, liarCount, rng });
  const boxesByPlayerId = generateBoxes({ layers: pool, playerIds, liarIds: imposterIds, history, currentGameIndex, rng });
  const declareOrder = makeDeclareOrder({ playerIds, rng });
  return {
    roundNumber,
    roundTypeId: BOX_ON_FIRE_ID,
    roundTypeName: BOX_ON_FIRE_NAME,
    roundTypeTagline: BOX_ON_FIRE_TAGLINE,
    categoryId: 'global',
    categoryLabel: BOX_ON_FIRE_NAME,
    categoryEmoji: '📦',
    promptKey: makeBoxRoundKey(Object.values(boxesByPlayerId)),
    hint: 'Mystery box',
    commonPrompt: null,
    imposterPrompt: null,
    aiPrompt: null,
    mediaPreviewLabel: null,
    mediaPackId: null,
    isAdultPrompt: false,
    bannedWords: [],
    mode: 'classic',
    imposterIds,
    boxSeed,
    boxesByPlayerId,
    declareOrder,
    liarCountHint: getLiarCountHint({ playerCount: playerIds.length, hostLiarCount }),
    layerHistoryIds: collectBoxLayerHistoryIds(boxesByPlayerId),
    mediaByPlayerId: {},
    promptsByPlayerId: Object.fromEntries(playerIds.map((id) => [
      id, boxesByPlayerId[id].empty ? EMPTY_BOX_PROMPT : boxesByPlayerId[id].caption,
    ])),
  };
}
```

```js
// src/rounds/boxOnFire/recordBoxHistory.js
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
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/buildRound.test.mjs`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/buildBoxOnFireRound.js src/rounds/boxOnFire/recordBoxHistory.js tests/rounds/boxOnFire/buildRound.test.mjs
git commit -m "feat(box-on-fire): add shared round builder and layer history recording"
```

### Task 13: Layer layout maths

**Files:**
- Create: `src/rounds/boxOnFire/layerLayout.js`
- Test: `tests/rounds/boxOnFire/layerLayout.test.mjs`

**Interfaces:**
- Produces: `STAGE_ASPECT = 4 / 3`, `STICKER_FILTER`, `computeBoxLayout(render) => DrawItem[]` in z-order `background, container, subject, headwear, held, container-front` (missing slots skipped), `layerToStyle(item) => CSS style object`, `collectBoxImageSources(boxes) => string[]` (unique, skips empty boxes; `boxes` may be an array or a `{ playerId: box }` map).
- `DrawItem` = `{ key, src, leftPct, topPct, widthPct, heightPct, rotateDeg, originXPct, originYPct, filter, fit: 'cover'|'contain' }`.
- Geometry (stage = 100 units wide × 75 tall): container width = `widthFrac × 100`, bottom at 96% of stage height, centred; subject height = `heightFrac × 75`, its `anchors.base` sits on the container `seat`; headwear width = `scale × subject width`, its `grip` sits on `anchors.head`, rotated by `anchors.head.angle` around the grip; held the same on `anchors.hold`; container front drawn last in the same box as the back.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/layerLayout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBoxLayout, layerToStyle, collectBoxImageSources, STICKER_FILTER } from '../../../src/rounds/boxOnFire/layerLayout.js';

const render = {
  background: { entryId: 'bg', src: '/bg.jpg', width: 1600, height: 1200 },
  container: { entryId: 'ct', src: '/ct.png', frontSrc: '/ct-front.png', width: 800, height: 600, seat: { x: 0.5, y: 0.4 }, widthFrac: 0.5 },
  subject: { entryId: 'sb', src: '/sb.png', width: 600, height: 800, heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.1, angle: 8 }, hold: { x: 0.3, y: 0.5 }, base: { x: 0.5, y: 1 } } },
  headwear: { entryId: 'hw', src: '/hw.png', width: 600, height: 512, grip: { x: 0.5, y: 0.9 }, scale: 0.5 },
  held: null,
  tintFilter: 'hue-rotate(260deg)',
};
const close = (a, b) => Math.abs(a - b) < 1e-9;

test('z-order and skipped slots', () => {
  assert.deepEqual(computeBoxLayout(render).map((i) => i.key), ['background', 'container', 'subject', 'headwear', 'container-front']);
});

test('subject base sits on the container seat; hat grip sits on the head', () => {
  const items = Object.fromEntries(computeBoxLayout(render).map((i) => [i.key, i]));
  const ct = items.container; const sb = items.subject; const hw = items.headwear;
  const seatX = ct.leftPct + 0.5 * ct.widthPct;
  const seatY = ct.topPct + 0.4 * ct.heightPct;
  assert.ok(close(sb.leftPct + 0.5 * sb.widthPct, seatX));
  assert.ok(close(sb.topPct + 1 * sb.heightPct, seatY));
  assert.ok(close(hw.leftPct + 0.5 * hw.widthPct, sb.leftPct + 0.5 * sb.widthPct));
  assert.ok(close(hw.topPct + 0.9 * hw.heightPct, sb.topPct + 0.1 * sb.heightPct));
  assert.equal(hw.rotateDeg, 8);
  assert.ok(close(ct.topPct + ct.heightPct, 96));
  assert.equal(items['container-front'].src, '/ct-front.png');
  assert.equal(items['container-front'].topPct, ct.topPct);
});

test('subject filter combines tint and sticker; background is not stickered', () => {
  const items = Object.fromEntries(computeBoxLayout(render).map((i) => [i.key, i]));
  assert.equal(items.subject.filter, `hue-rotate(260deg) ${STICKER_FILTER}`);
  assert.equal(items.headwear.filter, STICKER_FILTER);
  assert.equal(items.background.filter, 'none');
  assert.equal(items.background.fit, 'cover');
});

test('layerToStyle produces percentage CSS', () => {
  const style = layerToStyle(computeBoxLayout(render).find((i) => i.key === 'headwear'));
  assert.equal(style.position, 'absolute');
  assert.match(style.left, /%$/);
  assert.equal(style.transform, 'rotate(8deg)');
  assert.match(style.transformOrigin, /^[\d.]+% [\d.]+%$/);
});

test('collectBoxImageSources dedupes and skips empty boxes', () => {
  assert.deepEqual(
    collectBoxImageSources({ a: { empty: false, render }, b: { empty: true }, c: { empty: false, render } }),
    ['/bg.jpg', '/ct.png', '/sb.png', '/hw.png', '/ct-front.png'],
  );
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/layerLayout.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement**

```js
// src/rounds/boxOnFire/layerLayout.js
export const STAGE_ASPECT = 4 / 3;
const STAGE_W = 100;
const STAGE_H = 75;
const CONTAINER_BOTTOM = 0.96 * STAGE_H;
export const STICKER_FILTER = 'drop-shadow(0 0 0.12rem #fff) drop-shadow(0 0 0.08rem #fff) drop-shadow(0 0.35rem 0.45rem rgba(0,0,0,0.45))';

const aspect = (layer) => (layer.height || 1) / (layer.width || 1);

function item(key, layer, box, { src = layer.src, rotateDeg = 0, origin = { x: 0.5, y: 0.5 }, filter = STICKER_FILTER, fit = 'contain' } = {}) {
  return {
    key,
    src,
    leftPct: (box.left / STAGE_W) * 100,
    topPct: (box.top / STAGE_H) * 100,
    widthPct: (box.width / STAGE_W) * 100,
    heightPct: (box.height / STAGE_H) * 100,
    rotateDeg,
    originXPct: origin.x * 100,
    originYPct: origin.y * 100,
    filter,
    fit,
  };
}

function attach(layer, point, parentWidth) {
  const width = (layer.scale || 0.3) * parentWidth;
  const height = width * aspect(layer);
  return { left: point.x - layer.grip.x * width, top: point.y - layer.grip.y * height, width, height };
}

export function computeBoxLayout(render) {
  if (!render) return [];
  const items = [];
  if (render.background) {
    items.push(item('background', render.background, { left: 0, top: 0, width: STAGE_W, height: STAGE_H }, { filter: 'none', fit: 'cover' }));
  }
  const ct = render.container;
  const sb = render.subject;
  if (!ct || !sb) return items;
  const cw = (ct.widthFrac || 0.5) * STAGE_W;
  const ch = cw * aspect(ct);
  const ctBox = { left: (STAGE_W - cw) / 2, top: CONTAINER_BOTTOM - ch, width: cw, height: ch };
  items.push(item('container', ct, ctBox));
  const seat = { x: ctBox.left + ct.seat.x * cw, y: ctBox.top + ct.seat.y * ch };
  const sh = (sb.heightFrac || 0.5) * STAGE_H;
  const sw = sh / aspect(sb);
  const sbBox = { left: seat.x - sb.anchors.base.x * sw, top: seat.y - sb.anchors.base.y * sh, width: sw, height: sh };
  const subjectFilter = render.tintFilter ? `${render.tintFilter} ${STICKER_FILTER}` : STICKER_FILTER;
  items.push(item('subject', sb, sbBox, { filter: subjectFilter }));
  for (const [key, anchorName] of [['headwear', 'head'], ['held', 'hold']]) {
    const layer = render[key];
    if (!layer) continue;
    const anchor = sb.anchors[anchorName];
    const point = { x: sbBox.left + anchor.x * sw, y: sbBox.top + anchor.y * sh };
    items.push(item(key, layer, attach(layer, point, sw), { rotateDeg: anchor.angle || 0, origin: layer.grip }));
  }
  if (ct.frontSrc) items.push(item('container-front', ct, ctBox, { src: ct.frontSrc }));
  return items;
}

export function layerToStyle(drawItem) {
  return {
    position: 'absolute',
    left: `${drawItem.leftPct}%`,
    top: `${drawItem.topPct}%`,
    width: `${drawItem.widthPct}%`,
    height: `${drawItem.heightPct}%`,
    objectFit: drawItem.fit,
    transform: drawItem.rotateDeg ? `rotate(${drawItem.rotateDeg}deg)` : undefined,
    transformOrigin: `${drawItem.originXPct}% ${drawItem.originYPct}%`,
    filter: drawItem.filter,
    pointerEvents: 'none',
    userSelect: 'none',
  };
}

export function collectBoxImageSources(boxes) {
  const list = Array.isArray(boxes) ? boxes : Object.values(boxes || {});
  const sources = new Set();
  for (const box of list) {
    if (!box || box.empty || !box.render) continue;
    for (const drawItem of computeBoxLayout(box.render)) sources.add(drawItem.src);
  }
  return [...sources];
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/layerLayout.test.mjs`
Expected: PASS (5 tests). `collectBoxImageSources` walks draw items in z-order, so the front layer comes last, as asserted.

- [ ] **Step 5: Commit**

```bash
git add src/rounds/boxOnFire/layerLayout.js tests/rounds/boxOnFire/layerLayout.test.mjs
git commit -m "feat(box-on-fire): add anchor-based layer layout maths"
```

### Task 14: Online server round-type switch, host setting and privacy

**Files:**
- Modify: `server/storage/lobbyStore.js`
- Test: `tests/server/lobbyStore.boxOnFire.test.mjs`

**Interfaces:**
- Consumes: `buildBoxOnFireRound` (Task 12), `buildLayerPool`, `isBoxOnFireAvailable` (Task 8), `MASHUP_LAYER_MANIFESTS` (Task 6), existing `toPickerHistory`, `ingestPlayerHistory`.
- Produces (named exports from `lobbyStore.js`): `ONLINE_ROUND_TYPE_IDS = ['prompt', 'boxonfire']`, `sanitizeRoundTypeIds(raw) => string[]` (default `['prompt']`), `chooseServerRoundTypeId(settings, roundNumber, pool)` (cycles through the enabled ids by round number; drops `boxonfire` when the pool is unavailable).
- Lobby settings gain `roundTypeIds` (sent by the client in `POST /api/lobbies` `settings`; `server/lobbyServer.js` already forwards `req.body.settings`, so no route changes).
- `createInMemoryLobbyStore` and `createRedisLobbyStore` accept `mashupLayerManifests` (default `MASHUP_LAYER_MANIFESTS`), so tests can inject the fixture.
- Public snapshot (`toPublicRound`): `boxSeed` is never exposed; `boxesByPlayerId` and `layerHistoryIds` only in `liar-reveal`, `results`, `final`. `declareOrder`, `liarCountHint` and `voided` are public.
- Private view (`toPrivateRoundForPlayer`) adds `box`, `declareOrder`, `liarCountHint`.
- Both `startLobby` and `createNextRound` record `promptKey` plus `layerHistoryIds` into `sessionPromptIds` and the lobby history via one helper, `recordRoundInSession`.

- [ ] **Step 1: Write the failing test**

```js
// tests/server/lobbyStore.boxOnFire.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInMemoryLobbyStore, toClientSnapshot, sanitizeRoundTypeIds, chooseServerRoundTypeId,
} from '../../server/storage/lobbyStore.js';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../src/rounds/boxOnFire/layerPool.js';
import { EMPTY_BOX_PROMPT } from '../../src/rounds/boxOnFire/boxOnFireCopy.js';

const HOUR_MS = 1000 * 60 * 60;
const SECRET_KEYS = ['boxesByPlayerId', 'layerHistoryIds', 'boxSeed', 'imposterIds', 'promptsByPlayerId'];

async function makeLobby({ playerCount = 4, settings = { roundTypeIds: ['boxonfire'] }, manifests = [buildFixtureManifest()] } = {}) {
  const store = createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS, mashupLayerManifests: manifests });
  const created = await store.createLobby({ hostName: 'Hosty', hostPlayer: { name: 'Hosty', clientId: 'client-host' }, settings });
  const code = created.lobby.code;
  const members = [{ player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' }];
  for (let i = 2; i <= playerCount; i += 1) {
    const joined = await store.upsertPlayer(code, { name: `Player ${i}`, clientId: `client-${i}` });
    members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: `client-${i}` });
  }
  for (const member of members) {
    const ready = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    assert.equal(ready.error, undefined, ready.error);
    member.sessionToken = ready.sessionToken;
  }
  const started = await store.startLobby(code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  members[0].sessionToken = started.sessionToken;
  return { store, code, members, started };
}

async function advance(store, code, member) {
  const result = await store.advanceRoundPhase(code, member.player.id, member.sessionToken);
  assert.equal(result.error, undefined, result.error);
  member.sessionToken = result.sessionToken;
  return result;
}

async function voteAll(store, code, members) {
  let last = null;
  for (const [index, member] of members.entries()) {
    const target = members[(index + 1) % members.length].player.id;
    last = await store.submitRoundVote(code, member.player.id, target, member.sessionToken);
    assert.equal(last.error, undefined, last.error);
    member.sessionToken = last.sessionToken;
  }
  return last;
}

test('settings: roundTypeIds sanitised, default Hot Seat', () => {
  assert.deepEqual(sanitizeRoundTypeIds(undefined), ['prompt']);
  assert.deepEqual(sanitizeRoundTypeIds([]), ['prompt']);
  assert.deepEqual(sanitizeRoundTypeIds(['boxonfire', 'video', 'nope', 'boxonfire']), ['boxonfire']);
  const pool = buildLayerPool([buildFixtureManifest()]);
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['prompt', 'boxonfire'] }, 1, pool), 'prompt');
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['prompt', 'boxonfire'] }, 2, pool), 'boxonfire');
  assert.equal(chooseServerRoundTypeId({ roundTypeIds: ['boxonfire'] }, 1, buildLayerPool([])), 'prompt');
});

test('default lobbies still play Hot Seat', async () => {
  const { store, started } = await makeLobby({ settings: {} });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  assert.deepEqual(toClientSnapshot(started.lobby).settings.roundTypeIds, ['prompt']);
  await store.shutdown();
});

test('box rounds hide every secret from public snapshots before the reveal', async () => {
  const { store, code, members, started } = await makeLobby();
  const round = started.lobby.activeRound;
  assert.equal(round.roundTypeId, 'boxonfire');
  const publicRound = toClientSnapshot(started.lobby).activeRound;
  for (const key of SECRET_KEYS) assert.equal(key in publicRound, false, `${key} leaked`);
  assert.equal(publicRound.declareOrder.length, 4);
  assert.equal(publicRound.liarCountHint, 'one');
  const lobby = await store.getLobby(code);
  for (const id of round.layerHistoryIds) assert.ok(lobby.sessionPromptIds.includes(id));
  assert.ok(lobby.sessionPromptIds.includes(round.promptKey));
  await store.shutdown();
  void members;
});

test('each player privately gets only their own box', async () => {
  const { store, code, members, started } = await makeLobby();
  const liarIds = started.lobby.activeRound.imposterIds;
  for (const member of members) {
    const view = await store.getPlayerRoundView(code, member.player.id, member.sessionToken);
    assert.equal(view.error, undefined, view.error);
    const isLiar = liarIds.includes(member.player.id);
    assert.equal(view.round.box.empty, isLiar);
    assert.equal(view.round.prompt, isLiar ? EMPTY_BOX_PROMPT : view.round.box.caption);
    assert.equal(view.round.declareOrder.length, 4);
    assert.equal('boxesByPlayerId' in view.round, false);
  }
  await store.shutdown();
});

test('boxes are revealed after voting; the seed never is', async () => {
  const { store, code, members } = await makeLobby();
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  const voted = await voteAll(store, code, members);
  assert.equal(voted.round.phase, 'liar-reveal');
  const publicRound = toClientSnapshot(voted.lobby).activeRound;
  assert.equal(Object.keys(publicRound.boxesByPlayerId).length, 4);
  assert.ok(Array.isArray(publicRound.imposterIds));
  assert.equal('boxSeed' in publicRound, false);
  await store.shutdown();
});

test('mixed setting alternates Hot Seat and Box on Fire', async () => {
  const { store, code, members, started } = await makeLobby({ settings: { roundTypeIds: ['prompt', 'boxonfire'] } });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await advance(store, code, members[0]);
  await voteAll(store, code, members);
  await advance(store, code, members[0]);
  const next = await store.createNextRound(code, members[0].clientId, members[0].sessionToken);
  assert.equal(next.error, undefined, next.error);
  assert.equal(next.lobby.activeRound.roundTypeId, 'boxonfire');
  await store.shutdown();
});

test('box setting with no shipped layers falls back to Hot Seat', async () => {
  const { store, started } = await makeLobby({ manifests: [] });
  assert.equal(started.lobby.activeRound.roundTypeId, 'prompt');
  await store.shutdown();
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/server/lobbyStore.boxOnFire.test.mjs`
Expected: FAIL with `SyntaxError: The requested module '../../server/storage/lobbyStore.js' does not provide an export named 'sanitizeRoundTypeIds'`.

- [ ] **Step 3: Add imports, constants and settings sanitising**

At the top of `server/storage/lobbyStore.js`, after the existing imports:

```js
import { buildBoxOnFireRound } from '../../src/rounds/boxOnFire/buildBoxOnFireRound.js';
import { buildLayerPool, isBoxOnFireAvailable } from '../../src/rounds/boxOnFire/layerPool.js';
import { MASHUP_LAYER_MANIFESTS } from '../../src/data/generatedMashupLayerManifests.js';
```

Add `roundTypeIds: ['prompt'],` to `DEFAULT_LOBBY_SETTINGS` (after `inviteUsernames: [],`). Below `DEFAULT_LOBBY_SETTINGS` add:

```js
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
```

In `sanitizeLobbySettings`, change the first line to `if (!raw || typeof raw !== 'object') return { ...DEFAULT_LOBBY_SETTINGS, roundTypeIds: ['prompt'] };` and add to the returned object (after `inviteUsernames,`):

```js
    roundTypeIds: sanitizeRoundTypeIds(raw.roundTypeIds),
```

- [ ] **Step 4: Split round building into Hot Seat and Box on Fire**

Rename the existing `function buildAuthoritativeRound(lobby, roundNumber = 1) {` to `function buildHotSeatRound(lobby, roundNumber = 1) {` (body unchanged). Add below it:

```js
function buildServerBoxRound(lobby, roundNumber, pool) {
  const players = lobby.players || [];
  const { history, currentGameIndex } = toPickerHistory(lobby.promptHistory, lobby.sessionPromptIds || []);
  const core = buildBoxOnFireRound({
    players, roundNumber, seed: randomInt(0, 0xffffffff), pool, history, currentGameIndex, hostLiarCount: 1,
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

function buildAuthoritativeRound(lobby, roundNumber = 1, getLayerPool = null) {
  const pool = getLayerPool ? getLayerPool(Boolean(lobby.settings?.adultMode)) : null;
  if (chooseServerRoundTypeId(lobby.settings, roundNumber, pool) === 'boxonfire') {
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
```

- [ ] **Step 5: Wire the store core**

Add `getLayerPool = () => null,` to the `buildStoreCore({ ... })` parameter list. In `startLobby`, replace:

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

with:

```js
      const firstRound = buildAuthoritativeRound(lobby, 1, getLayerPool);
      if (!firstRound) return { error: 'round-generation-failed' };
      lobby.activeRound = firstRound;
      lobby.roundCounter = 1;
      recordRoundInSession(lobby, firstRound);
```

In `createNextRound`, make the same change (`buildAuthoritativeRound(lobby, nextRoundNumber, getLayerPool)` and `recordRoundInSession(lobby, nextRound)` instead of the two history statements).

In `createInMemoryLobbyStore`, add `mashupLayerManifests = MASHUP_LAYER_MANIFESTS,` to the options and `getLayerPool: createLayerPoolGetter(mashupLayerManifests),` to the `buildStoreCore({ ... })` call. Do the same in `createRedisLobbyStore`.

- [ ] **Step 6: Privacy in public and private views**

In `toPublicRound`, add `boxesByPlayerId, layerHistoryIds, boxSeed,` to the destructured secrets, and in the reveal-phase return add:

```js
      boxesByPlayerId: boxesByPlayerId ?? null,
      layerHistoryIds: Array.isArray(layerHistoryIds) ? [...layerHistoryIds] : [],
```

Extend the comment: "Box on Fire boxes would leak the secret liar count, and `boxSeed` would let a client rebuild every box, so the seed is never sent."

In `toPrivateRoundForPlayer`, add to the returned object:

```js
    box: round.boxesByPlayerId?.[playerId] || null,
    declareOrder: Array.isArray(round.declareOrder) ? round.declareOrder : [],
    liarCountHint: round.liarCountHint || null,
```

- [ ] **Step 7: Run it to see it pass, then all server tests**

```bash
node --test tests/server/lobbyStore.boxOnFire.test.mjs
npm run test:server
```

Expected: PASS (7 tests). All existing server tests still PASS (Hot Seat behaviour unchanged).

- [ ] **Step 8: Commit**

```bash
git add server/storage/lobbyStore.js tests/server/lobbyStore.boxOnFire.test.mjs
git commit -m "feat(box-on-fire): add online round-type switch, host setting and box privacy"
```

### Task 15: Leaver fix (liar leaves mid-round)

**Files:**
- Modify: `server/storage/lobbyStore.js` (`removePlayer`, new exported `applyBoxLeaver`)
- Test: `tests/server/lobbyStore.boxLeaver.test.mjs`

**Interfaces:**
- Produces: `applyBoxLeaver(round, leavingPlayerId) => { voided: boolean }`. Only for `roundTypeId === 'boxonfire'` and only before `liar-reveal`. It removes the leaver's box, prompt and declare slot; if they were a liar it prunes them from `imposterIds`; if no liars remain it sets `round.voided = true`, `round.voidReason = 'liar-left'`, a zero-points `resolution` with `voided: true`, and jumps to `liar-reveal`. Other round types are untouched (a known gap kept out of scope).

- [ ] **Step 1: Write the failing test**

```js
// tests/server/lobbyStore.boxLeaver.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryLobbyStore, toClientSnapshot, applyBoxLeaver } from '../../server/storage/lobbyStore.js';
import { buildFixtureManifest } from '../fixtures/mashup/fixtureLayerManifest.mjs';

const HOUR_MS = 1000 * 60 * 60;

async function startBoxLobby(playerCount) {
  const store = createInMemoryLobbyStore({ sessionTokenTtlMs: HOUR_MS, mashupLayerManifests: [buildFixtureManifest()] });
  const created = await store.createLobby({ hostName: 'Hosty', hostPlayer: { name: 'Hosty', clientId: 'client-host' }, settings: { roundTypeIds: ['boxonfire'] } });
  const code = created.lobby.code;
  const members = [{ player: created.player, sessionToken: created.sessionToken, clientId: 'client-host' }];
  for (let i = 2; i <= playerCount; i += 1) {
    const joined = await store.upsertPlayer(code, { name: `Player ${i}`, clientId: `client-${i}` });
    members.push({ player: joined.player, sessionToken: joined.sessionToken, clientId: `client-${i}` });
  }
  for (const member of members) {
    const ready = await store.setPlayerReady(code, member.player.id, member.sessionToken, true);
    member.sessionToken = ready.sessionToken;
  }
  const started = await store.startLobby(code, members[0].clientId, members[0].sessionToken);
  assert.equal(started.error, undefined, started.error);
  return { store, code, round: started.lobby.activeRound };
}

test('the only liar leaving voids the round with no points', async () => {
  const { store, code, round } = await startBoxLobby(5);
  const liarId = round.imposterIds[0];
  const before = (await store.getLobby(code)).players.map((p) => p.score || 0);
  const { lobby } = await store.removePlayer(code, liarId);
  const active = lobby.activeRound;
  assert.equal(active.phase, 'liar-reveal');
  assert.equal(active.voided, true);
  assert.equal(active.voidReason, 'liar-left');
  assert.deepEqual(active.imposterIds, []);
  assert.equal(active.resolution.voided, true);
  assert.deepEqual(lobby.players.map((p) => p.score || 0), before.slice(0, lobby.players.length));
  assert.equal(toClientSnapshot(lobby).activeRound.voided, true);
  await store.shutdown();
});

test('a truth-teller leaving keeps the round going', async () => {
  const { store, code, round } = await startBoxLobby(5);
  const truthId = Object.keys(round.boxesByPlayerId).find((id) => !round.imposterIds.includes(id) && id !== round.chooserId);
  const { lobby } = await store.removePlayer(code, truthId);
  assert.equal(lobby.activeRound.phase, 'host-intro');
  assert.equal(lobby.activeRound.voided, undefined);
  assert.equal(truthId in lobby.activeRound.boxesByPlayerId, false);
  assert.equal(lobby.activeRound.declareOrder.includes(truthId), false);
  await store.shutdown();
});

test('applyBoxLeaver: one of two liars leaving continues; other round types untouched', () => {
  const twoLiars = { roundTypeId: 'boxonfire', phase: 'discussion', imposterIds: ['a', 'b'], boxesByPlayerId: { a: { empty: true }, b: { empty: true }, c: {} }, promptsByPlayerId: { a: 'x', b: 'x', c: 'y' }, declareOrder: ['c', 'a', 'b'] };
  assert.deepEqual(applyBoxLeaver(twoLiars, 'a'), { voided: false });
  assert.deepEqual(twoLiars.imposterIds, ['b']);
  assert.deepEqual(twoLiars.declareOrder, ['c', 'b']);
  const hotSeat = { roundTypeId: 'prompt', phase: 'discussion', imposterIds: ['a'] };
  assert.deepEqual(applyBoxLeaver(hotSeat, 'a'), { voided: false });
  assert.deepEqual(hotSeat.imposterIds, ['a']);
  const revealed = { roundTypeId: 'boxonfire', phase: 'results', imposterIds: ['a'], boxesByPlayerId: {}, declareOrder: [] };
  assert.deepEqual(applyBoxLeaver(revealed, 'a'), { voided: false });
  assert.deepEqual(revealed.imposterIds, ['a']);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/server/lobbyStore.boxLeaver.test.mjs`
Expected: FAIL with `does not provide an export named 'applyBoxLeaver'`.

- [ ] **Step 3: Implement**

Add near `toPrivateRoundForPlayer` in `server/storage/lobbyStore.js`:

```js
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
```

In `removePlayer`, directly after the `if (lobby.activeRound?.votesByPlayerId) { ... }` block, add:

```js
    if (lobby.activeRound) applyBoxLeaver(lobby.activeRound, playerId);
```

- [ ] **Step 4: Run it to see it pass, then all server tests**

```bash
node --test tests/server/lobbyStore.boxLeaver.test.mjs
npm run test:server
```

Expected: PASS (3 tests) and every existing server test still PASS.

- [ ] **Step 5: Commit**

```bash
git add server/storage/lobbyStore.js tests/server/lobbyStore.boxLeaver.test.mjs
git commit -m "fix(box-on-fire): void the round when the only liar leaves mid-round"
```

### Task 16: Box on Fire UI components

**Files:**
- Create: `tests/helpers/renderJsx.mjs`
- Create: `src/features/rounds/boxOnFire/MysteryBoxStage.jsx`, `MysteryBox.jsx`, `BoxRevealPanel.jsx`, `DeclareOrderPanel.jsx`, `BoxGallery.jsx`
- Test: `tests/rounds/boxOnFire/components.test.mjs`

**Interfaces:**
- Consumes: `computeBoxLayout`, `layerToStyle` (Task 13), copy (Task 4).
- Produces (default exports):
  - `MysteryBoxStage({ box, className })`: 4:3 stage, `role="img"`, `aria-label` = `box.altText` (or "Empty box"), one `<img data-layer>` per draw item.
  - `MysteryBox({ open, box })`: box art with a lid. Closed markup does not depend on `box`.
  - `BoxRevealPanel({ box, playerName, onlineMode, isLast, nextPlayerName, passLine, preloadSources, onDone, playSfx, flipSfxSrc, errorText, initialStage })`: stages `loading → closed → countdown → open`. The open button unlocks only after every preload source settles and at least `MIN_LOADING_MS = 900` has passed; the close button unlocks `REVEAL_MIN_DWELL_MS` after opening. No fire crackle, no liar styling. `initialStage` (`'loading' | 'closed' | 'open'`) is for tests and the dev harness.
  - `DeclareOrderPanel({ players, declareOrder, liarCountHint })`
  - `BoxGallery({ players, round })`: one tile per player who still has a box; liars show the empty box stamped `EMPTY_GALLERY_STAMP`; `round.voided` shows `VOIDED_ROUND_LINE`.
- Render tests compile JSX with the `esbuild` that Vite already installs (no new dependency) and render with `react-dom/server`.

- [ ] **Step 1: Confirm esbuild and React SSR resolve**

Run: `node -e "Promise.all([import('esbuild'), import('react-dom/server')]).then(([e]) => console.log('esbuild', e.version))"`
Expected: `esbuild 0.2x.x`. If esbuild is not hoisted to the top level of `node_modules`, stop and ask Jubba before adding it as a devDependency (free, pinned to Vite's version). Until then keep only the source-guard test from Step 2.

- [ ] **Step 2: Write the render helper and the failing tests**

```js
// tests/helpers/renderJsx.mjs
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const OUT_DIR = path.join(process.cwd(), 'node_modules', '.cache', 'pof-jsx-tests');

export async function importJsx(entryPath) {
  mkdirSync(OUT_DIR, { recursive: true });
  const outfile = path.join(OUT_DIR, `${path.basename(entryPath, '.jsx')}-${process.pid}-${Date.now()}.mjs`);
  await build({
    entryPoints: [entryPath], bundle: true, format: 'esm', platform: 'node', outfile, jsx: 'automatic',
    external: ['react', 'react-dom', 'react/jsx-runtime'], logLevel: 'silent',
  });
  return import(pathToFileURL(outfile).href);
}

// React 19's server renderer hoists <link rel="preload" as="image"> tags in front of the
// markup for every <img>. Strip them so tests compare the component's own markup.
const PRELOAD_LINKS = /^(?:<link rel="preload"[^>]*\/>)+/;

export function render(Component, props) {
  return renderToStaticMarkup(createElement(Component, props)).replace(PRELOAD_LINKS, '');
}
```

```js
// tests/rounds/boxOnFire/components.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJsx, render } from '../../helpers/renderJsx.mjs';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { buildBoxOnFireRound } from '../../../src/rounds/boxOnFire/buildBoxOnFireRound.js';

const DIR = 'src/features/rounds/boxOnFire';
const pool = buildLayerPool([buildFixtureManifest()]);
const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));
const round = buildBoxOnFireRound({ players, seed: 31337, pool, hostLiarCount: 2 });
const liarId = round.imposterIds[0];
const truthId = players.find((p) => !round.imposterIds.includes(p.id)).id;
const truthBox = round.boxesByPlayerId[truthId];
const liarBox = round.boxesByPlayerId[liarId];
const panelProps = { playerName: 'Sam', onlineMode: false, isLast: false, nextPlayerName: 'Alex', passLine: 'Pass it on', preloadSources: [], onDone: () => {} };

test('MysteryBoxStage draws every layer with alt text', async () => {
  const { default: MysteryBoxStage } = await importJsx(`${DIR}/MysteryBoxStage.jsx`);
  const html = render(MysteryBoxStage, { box: truthBox });
  assert.match(html, /role="img"/);
  assert.ok(html.includes(`aria-label="${truthBox.altText}"`));
  const expected = truthBox.layerHistoryIds.length + (truthBox.render.container.frontSrc ? 1 : 0);
  assert.equal((html.match(/data-layer=/g) || []).length, expected);
});

test('closed reveal markup is identical for truth-teller and liar (parity)', async () => {
  const { default: BoxRevealPanel } = await importJsx(`${DIR}/BoxRevealPanel.jsx`);
  for (const initialStage of ['loading', 'closed']) {
    assert.equal(
      render(BoxRevealPanel, { ...panelProps, box: truthBox, initialStage }),
      render(BoxRevealPanel, { ...panelProps, box: liarBox, initialStage }),
      `stage ${initialStage} differs`,
    );
  }
});

test('open reveal: same buttons and frame, different contents', async () => {
  const { default: BoxRevealPanel } = await importJsx(`${DIR}/BoxRevealPanel.jsx`);
  const truth = render(BoxRevealPanel, { ...panelProps, box: truthBox, initialStage: 'open' });
  const liar = render(BoxRevealPanel, { ...panelProps, box: liarBox, initialStage: 'open' });
  const buttons = (html) => html.match(/<button[^>]*>.*?<\/button>/g);
  assert.deepEqual(buttons(truth), buttons(liar));
  assert.match(truth, /Close box &amp; pass to Alex/);
  assert.ok(truth.includes(truthBox.caption));
  assert.match(liar, /Your box is EMPTY/);
  const rootClass = (html) => html.match(/^<div class="([^"]*)"/)[1];
  assert.equal(rootClass(truth), rootClass(liar));
});

test('declare panel lists everyone in order with the secret hint', async () => {
  const { default: DeclareOrderPanel } = await importJsx(`${DIR}/DeclareOrderPanel.jsx`);
  const html = render(DeclareOrderPanel, { players, declareOrder: round.declareOrder, liarCountHint: 'maybe-two' });
  const first = players.find((p) => p.id === round.declareOrder[0]).name;
  const last = players.find((p) => p.id === round.declareOrder[7]).name;
  assert.ok(html.indexOf(`1. ${first}`) >= 0 && html.indexOf(`8. ${last}`) > html.indexOf(`1. ${first}`));
  assert.match(html, /might be more than one empty box/);
});

test('gallery shows real pictures and empty stamps; voided banner', async () => {
  const { default: BoxGallery } = await importJsx(`${DIR}/BoxGallery.jsx`);
  const html = render(BoxGallery, { players, round });
  assert.equal((html.match(/EMPTY: made it all up/g) || []).length, round.imposterIds.length);
  assert.ok(html.includes(truthBox.caption));
  assert.match(render(BoxGallery, { players, round: { ...round, voided: true } }), /The liar fled the scene!/);
});

test('source guards: no crackle, dwell constant, no framer-motion', () => {
  const panel = readFileSync(`${DIR}/BoxRevealPanel.jsx`, 'utf8');
  assert.doesNotMatch(panel, /FIRE_CRACKLE|crackle|isImposter/i);
  assert.match(panel, /REVEAL_MIN_DWELL_MS/);
  for (const file of ['MysteryBoxStage', 'MysteryBox', 'BoxRevealPanel', 'DeclareOrderPanel', 'BoxGallery']) {
    assert.doesNotMatch(readFileSync(`${DIR}/${file}.jsx`, 'utf8'), /framer-motion/);
  }
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/components.test.mjs`
Expected: FAIL with an esbuild `Could not resolve` error for `MysteryBoxStage.jsx`.

- [ ] **Step 4: Implement the components**

```jsx
// src/features/rounds/boxOnFire/MysteryBoxStage.jsx
import { computeBoxLayout, layerToStyle } from '../../../rounds/boxOnFire/layerLayout.js';
import { EMPTY_BOX_LABEL } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function MysteryBoxStage({ box, className = '' }) {
  const items = box && !box.empty ? computeBoxLayout(box.render) : [];
  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl bg-black/40 ${className}`}
      style={{ aspectRatio: '4 / 3' }}
      role="img"
      aria-label={box && !box.empty ? box.altText : EMPTY_BOX_LABEL}
    >
      {items.map((item) => (
        <img key={item.key} src={item.src} alt="" draggable={false} data-layer={item.key} style={layerToStyle(item)} />
      ))}
    </div>
  );
}
```

```jsx
// src/features/rounds/boxOnFire/MysteryBox.jsx
import MysteryBoxStage from './MysteryBoxStage.jsx';
import { EMPTY_BOX_LABEL } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

const FACE = 'flex w-full items-center justify-center rounded-2xl';

export default function MysteryBox({ open = false, box = null }) {
  let inside = <div className={`${FACE} bg-[#d6009f] text-7xl font-black text-white`} style={{ aspectRatio: '4 / 3' }}>?</div>;
  if (open && box && !box.empty) inside = <MysteryBoxStage box={box} />;
  if (open && (!box || box.empty)) {
    inside = (
      <div className={`${FACE} bg-black/75`} style={{ aspectRatio: '4 / 3' }} role="img" aria-label={EMPTY_BOX_LABEL}>
        <span className="text-sm font-black uppercase tracking-[0.3em] text-white/60">{EMPTY_BOX_LABEL}</span>
      </div>
    );
  }
  return (
    <div className="relative mx-auto mt-6 w-full max-w-[26rem]">
      <div
        aria-hidden="true"
        className={`absolute -top-6 left-[-2%] z-10 h-9 w-[104%] rounded-xl border-4 border-white bg-[#f500c8] transition-transform duration-700 ${open ? '-translate-y-10 -rotate-12' : ''}`}
      />
      <div className="relative rounded-[1.6rem] border-4 border-white bg-[#b8008f] p-3 shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
        {inside}
      </div>
    </div>
  );
}
```

```jsx
// src/features/rounds/boxOnFire/BoxRevealPanel.jsx
import { useEffect, useState } from 'react';
import MysteryBox from './MysteryBox.jsx';
import { REVEAL_MIN_DWELL_MS, REVEAL_COUNTDOWN_FROM, getBoxRevealCopy } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export const MIN_LOADING_MS = 900;
const STEP_MS = 700;
const PRELOAD_TIMEOUT_MS = 8000;
const BUTTON = 'h-12 w-full max-w-[26rem] rounded-[1.5rem] border-2 border-white px-6 text-lg font-black uppercase text-white disabled:opacity-50';

function preload(sources) {
  return Promise.all(sources.map((src) => new Promise((resolve) => {
    const image = new Image();
    image.onload = resolve;
    image.onerror = resolve;
    image.src = src;
  })));
}

export default function BoxRevealPanel({
  box, playerName = '', onlineMode = false, isLast = false, nextPlayerName = '', passLine = '',
  preloadSources = [], onDone = () => {}, playSfx = () => {}, flipSfxSrc = null, errorText = '',
  initialStage = 'loading',
}) {
  const [stage, setStage] = useState(initialStage);
  const [count, setCount] = useState(REVEAL_COUNTDOWN_FROM);
  const [canClose, setCanClose] = useState(false);
  const copy = getBoxRevealCopy({ box, onlineMode, isLast, nextPlayerName });

  useEffect(() => {
    if (stage !== 'loading') return undefined;
    let cancelled = false;
    const floor = new Promise((resolve) => setTimeout(resolve, MIN_LOADING_MS));
    const timeout = new Promise((resolve) => setTimeout(resolve, PRELOAD_TIMEOUT_MS));
    Promise.all([floor, Promise.race([preload(preloadSources), timeout])]).then(() => {
      if (!cancelled) setStage('closed');
    });
    return () => { cancelled = true; };
  }, [stage, preloadSources]);

  useEffect(() => {
    if (stage !== 'countdown') return undefined;
    if (count === 0) {
      if (flipSfxSrc) playSfx(flipSfxSrc, { volume: 0.58 });
      setStage('open');
      return undefined;
    }
    const timer = setTimeout(() => setCount((value) => value - 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [stage, count, flipSfxSrc, playSfx]);

  useEffect(() => {
    if (stage !== 'open') return undefined;
    const timer = setTimeout(() => setCanClose(true), REVEAL_MIN_DWELL_MS);
    return () => clearTimeout(timer);
  }, [stage]);

  const heading = onlineMode ? `Your box, ${playerName}` : `Pass the phone to ${playerName}`;
  let bodyText = '';
  if (stage === 'open') bodyText = copy.bodyText;
  if (stage === 'countdown') bodyText = String(count);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col items-center px-3 py-3 text-center">
      <h2 className="mt-1 text-2xl font-black leading-tight text-yellow-300 sm:text-3xl">{heading}</h2>
      {passLine ? <p className="mt-2 rounded-[1.5rem] bg-fuchsia-500/35 px-4 py-3 text-sm font-semibold text-white">{passLine}</p> : null}
      {errorText ? <p className="mt-3 rounded-2xl bg-red-500/10 p-3 text-sm text-red-100">{errorText}</p> : null}
      <MysteryBox open={stage === 'open'} box={stage === 'open' ? box : null} />
      <p className="mt-4 min-h-[3.5rem] max-w-[26rem] text-lg font-bold text-white" aria-live="polite">{bodyText}</p>
      {stage !== 'open' ? (
        <button
          type="button"
          className={`${BUTTON} bg-[#f500c8]`}
          disabled={stage !== 'closed'}
          onClick={() => { setCount(REVEAL_COUNTDOWN_FROM); setStage('countdown'); }}
        >
          {stage === 'loading' ? 'Getting the boxes ready…' : copy.openLabel}
        </button>
      ) : (
        <button type="button" className={`${BUTTON} bg-white/10`} disabled={!canClose} onClick={onDone}>
          {copy.closeLabel}
        </button>
      )}
    </div>
  );
}
```

```jsx
// src/features/rounds/boxOnFire/DeclareOrderPanel.jsx
import { getDeclareHintText } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function DeclareOrderPanel({ players = [], declareOrder = [], liarCountHint = 'one' }) {
  const byId = new Map(players.map((player) => [player.id, player]));
  const ordered = declareOrder.map((id) => byId.get(id)).filter(Boolean);
  return (
    <section className="rounded-[1.6rem] border border-white/15 bg-black/30 p-4 text-left text-white">
      <h3 className="text-lg font-black uppercase text-yellow-300">Declare your box, in this order</h3>
      <p className="mt-1 text-sm text-white/80">Say what was in your box. Then the room grills you.</p>
      <ol className="mt-3 space-y-1">
        {ordered.map((player, index) => <li key={player.id} className="font-bold">{`${index + 1}. ${player.name}`}</li>)}
      </ol>
      <p className="mt-3 text-sm font-semibold text-fuchsia-200">{getDeclareHintText(liarCountHint)}</p>
    </section>
  );
}
```

```jsx
// src/features/rounds/boxOnFire/BoxGallery.jsx
import MysteryBoxStage from './MysteryBoxStage.jsx';
import { EMPTY_GALLERY_STAMP, VOIDED_ROUND_LINE } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function BoxGallery({ players = [], round }) {
  const boxes = round?.boxesByPlayerId || {};
  const shown = players.filter((player) => boxes[player.id]);
  return (
    <section className="space-y-3">
      {round?.voided ? <p className="rounded-2xl bg-red-500/20 p-3 text-center font-black text-white">{VOIDED_ROUND_LINE}</p> : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((player) => {
          const box = boxes[player.id];
          return (
            <figure key={player.id} className="rounded-[1.4rem] border border-white/15 bg-black/30 p-2 text-white">
              {box.empty ? (
                <div className="relative flex w-full items-center justify-center rounded-2xl bg-black/75" style={{ aspectRatio: '4 / 3' }}>
                  <span className="-rotate-6 rounded-lg border-4 border-red-400 px-3 py-1 text-base font-black uppercase text-red-300">{EMPTY_GALLERY_STAMP}</span>
                </div>
              ) : (
                <MysteryBoxStage box={box} />
              )}
              <figcaption className="mt-2 text-sm">
                <span className="font-black text-yellow-300">{player.name}</span>
                <span>{box.empty ? ' had an empty box' : ` ${box.caption}`}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Run it to see it pass**

Run: `node --test tests/rounds/boxOnFire/components.test.mjs`
Expected: PASS (6 tests). `tailwind.config.js` already scans `./src/**/*.{js,jsx}`, so the new classes are included in the build.

- [ ] **Step 6: Commit**

```bash
git add tests/helpers/renderJsx.mjs src/features/rounds/boxOnFire tests/rounds/boxOnFire/components.test.mjs
git commit -m "feat(box-on-fire): add mystery box, reveal, declare and gallery components"
```

### Task 17: Wire pass-the-phone in App.jsx

**Files:**
- Modify: `src/App.jsx`
- Test: `tests/rounds/boxOnFire/appWiring.test.mjs`

**Interfaces:**
- Consumes: everything above. `App.jsx` (about 384 KB) has no component tests, so this task uses source wiring guards, and Task 19 adds the harness checks. Keep every edit a small branch; do not restructure existing screens.

- [ ] **Step 1: Write the failing wiring test**

```js
// tests/rounds/boxOnFire/appWiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');
const between = (start, end) => {
  const from = app.indexOf(start);
  assert.ok(from >= 0, `missing ${start}`);
  return app.slice(from, app.indexOf(end, from + start.length));
};

test('round type is a no-category round with a mascot and rule copy', () => {
  assert.match(app, /NO_CATEGORY_SELECTION_ROUND_TYPE_IDS = new Set\(\[[^\]]*"boxonfire"/);
  assert.match(app, /boxonfire: \{ name: "Ian Poster", face: "📦"/);
  assert.match(between('function getRoundRuleText', '\n}\n'), /"boxonfire"\) return getBoxRuleText\(\)/);
  assert.match(between('function getInstructionHostLines', '\n}\n'), /getBoxInstructionLines\(liarCountHint\)/);
  assert.match(between('function getHostExamplePrompts', '\n}\n'), /getBoxHostExamplePrompts\(\)/);
});

test('buildLocalRound branches to the shared builder; history is recorded', () => {
  assert.match(between('function buildLocalRound(', 'function calculateRoundResolutionLocal'), /=== "boxonfire"[\s\S]*buildBoxOnFireRound\(/);
  assert.match(between('function chooseCategory(', 'setRevealIndex(0)'), /recordBoxHistory\(devicePromptHistory, built\)/);
});

test('screens branch for box rounds', () => {
  assert.match(app, /screen === "reveal" && round && round\.roundTypeId !== "boxonfire"/);
  assert.match(app, /<BoxRevealPanel[\s\S]*?preloadSources=/);
  assert.match(app, /<DeclareOrderPanel/);
  assert.match(app, /<BoxGallery/);
  assert.match(app, /screen === "liar-reveal" && round && round\.voided/);
  assert.match(app, /resultLine=\{round\.voided \? VOIDED_ROUND_LINE : copyState\.result\}/);
});

test('discussion and voting never read liar ids (secret count)', () => {
  assert.doesNotMatch(between('function DiscussionScreen(', 'function VotingScreen('), /imposterIds/);
  assert.doesNotMatch(between('function VotingScreen(', 'function LiarRevealScreen('), /imposterIds/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/appWiring.test.mjs`
Expected: the first three tests FAIL. The fourth passes today (checked on `e160920`: neither screen reads `imposterIds`) and guards against regressions.

- [ ] **Step 3: Imports and static tables**

Add next to the other `./data` imports in `src/App.jsx`:

```js
import { buildBoxOnFireRound } from "./rounds/boxOnFire/buildBoxOnFireRound.js";
import { recordBoxHistory } from "./rounds/boxOnFire/recordBoxHistory.js";
import { collectBoxLayerHistoryIds } from "./rounds/boxOnFire/layerHistoryIds.js";
import { collectBoxImageSources } from "./rounds/boxOnFire/layerLayout.js";
import { makeClientRoundSeed } from "./rounds/boxOnFire/seededRng.js";
import { BOX_ON_FIRE_AVAILABLE, BOX_ON_FIRE_POOL, buildLayerPool } from "./rounds/boxOnFire/layerPool.js";
import {
  getBoxRuleText, getBoxInstructionLines, getBoxHostExamplePrompts, VOIDED_ROUND_LINE,
} from "./rounds/boxOnFire/boxOnFireCopy.js";
import BoxRevealPanel from "./features/rounds/boxOnFire/BoxRevealPanel.jsx";
import DeclareOrderPanel from "./features/rounds/boxOnFire/DeclareOrderPanel.jsx";
import BoxGallery from "./features/rounds/boxOnFire/BoxGallery.jsx";
```

(`MASHUP_LAYER_MANIFESTS` is already imported from Task 7.)

- Line ~320: `const NO_CATEGORY_SELECTION_ROUND_TYPE_IDS = new Set(["noise", "nameblame", "boxonfire"]);`
- `MASCOT_BY_ROUND_TYPE` (~1729): add `boxonfire: { name: "Ian Poster", face: "📦", blurb: "Mystery-box ringmaster." },`
- `getRoundRuleText` (~2145): first statement `if (roundTypeId === "boxonfire") return getBoxRuleText();`
- `getInstructionHostLines` (~2385): change the signature to `function getInstructionHostLines(roundTypeId = "prompt", { liarCountHint = "one" } = {})` and add first: `if (roundTypeId === "boxonfire") return getBoxInstructionLines(liarCountHint);`. Then run `rg -n "getInstructionHostLines\(" src/App.jsx` and, where a `round` is in scope, pass `{ liarCountHint: round?.liarCountHint }`.
- `getHostExamplePrompts` (~2441): first statement `if (roundTypeId === "boxonfire") return getBoxHostExamplePrompts();`
- Run `rg -n '"nameblame"' src/App.jsx`. Wherever no-category rounds are special-cased for compatibility (for example `categoriesAllowedForRoundType` or `pickCompatibleRoundTypeId`), treat `boxonfire` exactly like `nameblame`.

- [ ] **Step 4: `buildLocalRound` branch**

Directly after the `const selectedRoundType = selectedRoundTypeId ? ROUND_TYPES[selectedRoundTypeId] : pickRandom(PASS_THE_PHONE_ROUND_TYPES);` statement, add:

```js
  if (selectedRoundType?.id === "boxonfire") {
    const core = buildBoxOnFireRound({
      players,
      roundNumber,
      seed: makeClientRoundSeed(),
      pool: adultMode ? buildLayerPool(MASHUP_LAYER_MANIFESTS, { adultMode: true }) : BOX_ON_FIRE_POOL,
      history: promptHistory,
      currentGameIndex,
      hostLiarCount: liarCount,
    });
    if (!core) return null;
    return {
      ...core,
      chooserId: pickRandom(players).id,
      leaderId: pickRandom(players).id,
      grillData: {
        questionsPerPlayer: 0, micEnabled: false, ttsEnabled: false, transcript: [], askedCounts: {},
        cheatStrikesByPlayerId: {}, disqualifiedPlayerIds: [], scoreAdjustmentsByPlayerId: {},
        guessWinnerId: "", endedByCorrectGuess: false,
      },
    };
  }
```

In `chooseCategory`, after `devicePromptHistory.recordSeen(built.promptKey);`, add:

```js
    if (built.roundTypeId === "boxonfire") recordBoxHistory(devicePromptHistory, built);
```

- [ ] **Step 5: Reveal, discussion, liar reveal, results**

Change `{screen === "reveal" && round && (` (~10309) to `{screen === "reveal" && round && round.roundTypeId !== "boxonfire" && (`, then add right after that block:

```jsx
      {screen === "reveal" && round && round.roundTypeId === "boxonfire" && (
        <BrandedScreen wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC} overlayClassName="bg-black/45">
          <BoxRevealPanel
            key={`${round.promptKey || round.id || "online-round"}-${revealIndex}-${onlinePrivatePrompt?.roundId || "local"}`}
            playerName={onlineMode ? onlinePlayerName : players[revealIndex]?.name || ""}
            box={onlineMode ? onlinePrivatePrompt?.box || null : round.boxesByPlayerId?.[players[revealIndex]?.id] || null}
            onlineMode={onlineMode}
            isLast={revealIndex === players.length - 1}
            nextPlayerName={players[revealIndex + 1]?.name || ""}
            passLine={copyState.passPhone}
            preloadSources={onlineMode ? collectBoxImageSources([onlinePrivatePrompt?.box]) : collectBoxImageSources(round.boxesByPlayerId)}
            onDone={handleAdvanceReveal}
            playSfx={playSfx}
            flipSfxSrc={CARD_FLIP_SFX_SRC}
            errorText={onlineMode ? onlinePrivatePromptError : ""}
          />
        </BrandedScreen>
      )}
```

In pass-the-phone every player's reveal preloads the same full set of images, so an empty box can't open faster.

`DiscussionScreen`: add a prop `topSlot = null` and render `{topSlot}` directly after `<VoicePartyStatusStrip ... />`. At the render site (~10375) pass:

```jsx
          topSlot={round.roundTypeId === "boxonfire" ? (
            <DeclareOrderPanel players={players} declareOrder={round.declareOrder || []} liarCountHint={round.liarCountHint || "one"} />
          ) : null}
```

Liar reveal (~10424): change the condition to `{screen === "liar-reveal" && round && !round.voided && (` and add before it:

```jsx
      {screen === "liar-reveal" && round && round.voided && (
        <BrandedScreen wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC} overlayClassName="bg-black/45">
          <div className="mx-auto mt-24 max-w-md space-y-4 rounded-[1.6rem] bg-black/40 p-6 text-center text-white">
            <p className="text-2xl font-black">{VOIDED_ROUND_LINE}</p>
            <Button className={UI_PRIMARY_BUTTON_CLASS} onClick={finishLiarReveal}>Continue</Button>
          </div>
        </BrandedScreen>
      )}
```

(If `UI_PRIMARY_BUTTON_CLASS` isn't already imported from `./data/uiAssets`, add it to that import.)

`ResultsScreen`: add a prop `gallery = null` and render `{resultsStage === "summary" && gallery}` at the top of the summary content. At the render site, replace `resultLine={copyState.result}` with:

```jsx
          gallery={round.roundTypeId === "boxonfire" ? <BoxGallery players={players} round={round} /> : null}
          resultLine={round.voided ? VOIDED_ROUND_LINE : copyState.result}
```

- [ ] **Step 6: Run the wiring test, the whole suite and a build**

```bash
node --test tests/rounds/boxOnFire/appWiring.test.mjs
npm test
npx vite build
```

Expected: PASS (4 tests); full suite green; build succeeds with no new warnings beyond the existing large-chunk warning.

- [ ] **Step 7: Commit**

```bash
git add src/App.jsx tests/rounds/boxOnFire/appWiring.test.mjs
git commit -m "feat(box-on-fire): wire pass-the-phone reveal, declare order and box gallery"
```

### Task 18: Wire the online lobby in App.jsx

**Files:**
- Modify: `src/App.jsx` (`OnlineLobbySetupScreen`, its render site ~9946, `createOnlineLobby` ~9233, `fetchOnlinePrivatePrompt` ~8728, `syncOnlineRoundFromSnapshot` ~8761)
- Test: `tests/rounds/boxOnFire/appOnlineWiring.test.mjs`

**Interfaces:**
- Consumes: server setting `roundTypeIds`, private `box`, public `boxesByPlayerId` at reveal (Task 14).
- Produces: a host setting with three choices, shown only when `BOX_ON_FIRE_AVAILABLE`: "Hot Seat only" → `['prompt']`, "Mix in Box on Fire" → `['prompt', 'boxonfire']`, "Box on Fire only" → `['boxonfire']`.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/appOnlineWiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');
const between = (start, end) => {
  const from = app.indexOf(start);
  assert.ok(from >= 0, `missing ${start}`);
  return app.slice(from, app.indexOf(end, from + start.length));
};

test('host can choose online round types when layers ship', () => {
  assert.match(between('function OnlineLobbySetupScreen(', '}) {'), /roundTypeIds/);
  assert.match(app, /Mix in Box on Fire/);
  assert.match(app, /boxOnFireAvailable=\{BOX_ON_FIRE_AVAILABLE\}/);
  assert.match(between('async function createOnlineLobby()', 'seenPromptIds:'), /roundTypeIds: BOX_ON_FIRE_AVAILABLE \? onlineRoundTypeIds : \["prompt"\]/);
});

test('private boxes and revealed galleries feed the device history', () => {
  assert.match(between('async function fetchOnlinePrivatePrompt(', 'async function syncOnlineRoundFromSnapshot('), /recordBoxHistory\(devicePromptHistory, \{ layerHistoryIds: nextPrompt\.box\.layerHistoryIds \}\)/);
  assert.match(between('async function syncOnlineRoundFromSnapshot(', 'setRoundNumber('), /collectBoxLayerHistoryIds\(serverRound\.boxesByPlayerId\)/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/appOnlineWiring.test.mjs`
Expected: FAIL (no `roundTypeIds` in the setup screen props).

- [ ] **Step 3: Implement**

App state, next to `onlineLobbyMaxPlayers`:

```js
  const [onlineRoundTypeIds, setOnlineRoundTypeIds] = useState(["prompt"]);
```

`OnlineLobbySetupScreen`: add props `roundTypeIds = ["prompt"], setRoundTypeIds = () => {}, boxOnFireAvailable = false,` and render this next to the existing 18+ toggle:

```jsx
              {boxOnFireAvailable && (
                <div className="space-y-2">
                  <Label className="text-white">Round types</Label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {[
                      { label: "Hot Seat only", ids: ["prompt"] },
                      { label: "Mix in Box on Fire", ids: ["prompt", "boxonfire"] },
                      { label: "Box on Fire only", ids: ["boxonfire"] },
                    ].map((option) => {
                      const active = option.ids.join() === roundTypeIds.join();
                      return (
                        <button
                          key={option.label}
                          type="button"
                          className={`rounded-2xl px-4 py-3 ${active ? "bg-[#f500c8] text-white" : "border border-white/10 bg-white/5 text-white"}`}
                          onClick={() => setRoundTypeIds(option.ids)}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
```

At the `<OnlineLobbySetupScreen` render site add:

```jsx
          roundTypeIds={onlineRoundTypeIds}
          setRoundTypeIds={setOnlineRoundTypeIds}
          boxOnFireAvailable={BOX_ON_FIRE_AVAILABLE}
```

In `createOnlineLobby`, add to `settings` after `inviteUsernames: selectedFriendInviteUsernames,`:

```js
          roundTypeIds: BOX_ON_FIRE_AVAILABLE ? onlineRoundTypeIds : ["prompt"],
```

In `fetchOnlinePrivatePrompt`, inside `if (nextPrompt) {` after `setOnlinePrivatePrompt(nextPrompt);`:

```js
        if (Array.isArray(nextPrompt?.box?.layerHistoryIds)) {
          recordBoxHistory(devicePromptHistory, { layerHistoryIds: nextPrompt.box.layerHistoryIds });
        }
```

In `syncOnlineRoundFromSnapshot`, after the existing `recordSeen(serverRound.promptKey)` block:

```js
    if (serverRound.roundTypeId === "boxonfire" && serverRound.boxesByPlayerId) {
      recordBoxHistory(devicePromptHistory, { layerHistoryIds: collectBoxLayerHistoryIds(serverRound.boxesByPlayerId) });
    }
```

Online reveal keeps the existing `handleAdvanceReveal` behaviour for each player's "close" step, so no server phase logic changes.

- [ ] **Step 4: Run the tests and a build**

```bash
node --test tests/rounds/boxOnFire/appOnlineWiring.test.mjs
npm test
npx vite build
```

Expected: PASS (2 tests); full suite green; build OK.

- [ ] **Step 5: Regression smoke (local only)**

Run `npm run lobby:server` and `npm run dev`, then create a lobby in one browser and join from a second profile. With the generated layer module still empty, the round-type setting must be hidden and the lobby must play Hot Seat exactly as before. (The full online Box on Fire smoke runs in Task 23 once real layers exist.)

- [ ] **Step 6: Commit**

```bash
git add src/App.jsx tests/rounds/boxOnFire/appOnlineWiring.test.mjs
git commit -m "feat(box-on-fire): add online host round-type setting and private box history"
```

### Task 19: Dev preview harness, headless Chrome at 390 px and 1280 px, Expo WebView check

**Files:**
- Create: `src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx`
- Modify: `src/main.jsx` (dev-only branch at the start of `bootstrap()`)
- Test: `tests/rounds/boxOnFire/devPreview.test.mjs`

**Interfaces:**
- `/?pofDevPreview=boxonfire&view=<reveal-truth|reveal-liar|gallery|sheet|anchors>` works in `vite` dev only. It uses the real pool when `BOX_ON_FIRE_AVAILABLE`, otherwise generated SVG placeholder layers (no files, no network). About 1.5 s after render it sets `<html data-pof-overflow="yes|no">` as a horizontal overflow check.

- [ ] **Step 1: Write the failing test**

```js
// tests/rounds/boxOnFire/devPreview.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJsx, render } from '../../helpers/renderJsx.mjs';

test('main.jsx only loads the harness in dev', () => {
  const main = readFileSync('src/main.jsx', 'utf8');
  assert.match(main, /import\.meta\.env\.DEV && new URLSearchParams\(window\.location\.search\)\.get\("pofDevPreview"\) === "boxonfire"/);
  assert.match(main, /await import\("\.\/features\/rounds\/boxOnFire\/BoxOnFireDevPreview\.jsx"\)/);
});

test('harness renders every view', async () => {
  const { default: Preview } = await importJsx('src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx');
  for (const view of ['reveal-truth', 'reveal-liar', 'gallery', 'sheet', 'anchors']) {
    assert.ok(render(Preview, { view }).length > 200, view);
  }
  assert.match(render(Preview, { view: 'gallery' }), /EMPTY: made it all up/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/rounds/boxOnFire/devPreview.test.mjs`
Expected: FAIL (regex does not match `main.jsx`; harness file missing).

- [ ] **Step 3: Implement the harness**

```jsx
// src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx
import { useEffect } from 'react';
import BoxRevealPanel from './BoxRevealPanel.jsx';
import BoxGallery from './BoxGallery.jsx';
import MysteryBoxStage from './MysteryBoxStage.jsx';
import { BOX_ON_FIRE_AVAILABLE, BOX_ON_FIRE_POOL, LAYER_SLOTS } from '../../../rounds/boxOnFire/layerPool.js';
import { makeLayerHistoryId } from '../../../rounds/boxOnFire/layerHistoryIds.js';
import { buildBoxOnFireRound } from '../../../rounds/boxOnFire/buildBoxOnFireRound.js';
import { computeBoxLayout } from '../../../rounds/boxOnFire/layerLayout.js';

const COLOURS = { background: '#1e3a8a', container: '#f59e0b', subject: '#10b981', headwear: '#ef4444', held: '#8b5cf6' };
const COUNTS = { background: 6, container: 8, subject: 14, headwear: 8, held: 8 };
const SIZES = { background: [1600, 1200], container: [800, 600], subject: [600, 800], headwear: [600, 512], held: [512, 600] };
const PLAYERS = Array.from({ length: 12 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));

function svgUri(slot, index, [w, h]) {
  const shape = slot === 'background'
    ? `<rect width="${w}" height="${h}" fill="${COLOURS[slot]}"/>`
    : `<rect x="${w * 0.1}" y="${h * 0.1}" width="${w * 0.8}" height="${h * 0.8}" rx="${w * 0.12}" fill="${COLOURS[slot]}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${shape}<text x="50%" y="55%" font-size="${h / 8}" text-anchor="middle" fill="#fff" font-family="Arial">${slot} ${index}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildPreviewPool() {
  const pool = Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, []]));
  for (const slot of LAYER_SLOTS) {
    for (let i = 1; i <= COUNTS[slot]; i += 1) {
      const entryId = `${slot.slice(0, 2)}-preview-${i}`;
      const [width, height] = SIZES[slot];
      const id = makeLayerHistoryId(entryId);
      pool[slot].push({
        entryId, id, historyId: id, slot, src: svgUri(slot, i, SIZES[slot]), frontSrc: null, width, height,
        noun: `${slot} ${i}`, article: 'a', relation: 'sitting in', scenePhrase: `in preview place ${i}`,
        sizeClass: 'medium', holds: ['small', 'medium', 'large'], seat: { x: 0.5, y: 0.45 }, widthFrac: 0.5,
        heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.12, angle: -6 }, hold: { x: 0.3, y: 0.55 }, base: { x: 0.5, y: 0.97 } },
        grip: { x: 0.5, y: 0.9 }, scale: 0.4, normality: 1, tags: [], incompatibleTags: [], tintable: true,
      });
    }
  }
  return pool;
}

export default function BoxOnFireDevPreview({ view = 'reveal-truth' }) {
  const pool = BOX_ON_FIRE_AVAILABLE ? BOX_ON_FIRE_POOL : buildPreviewPool();
  const round = buildBoxOnFireRound({ players: PLAYERS, seed: 20261130, pool, hostLiarCount: 2 });
  const liarId = round.imposterIds[0];
  const truthId = PLAYERS.find((p) => !round.imposterIds.includes(p.id)).id;

  useEffect(() => {
    const timer = setTimeout(() => {
      const root = document.documentElement;
      root.dataset.pofOverflow = root.scrollWidth > window.innerWidth ? 'yes' : 'no';
    }, 1500);
    return () => clearTimeout(timer);
  }, [view]);

  let body;
  if (view === 'reveal-truth' || view === 'reveal-liar') {
    const box = round.boxesByPlayerId[view === 'reveal-truth' ? truthId : liarId];
    body = <BoxRevealPanel box={box} playerName="Sam" nextPlayerName="Alex" passLine="Preview" initialStage="open" />;
  } else if (view === 'gallery') {
    body = <BoxGallery players={PLAYERS} round={round} />;
  } else if (view === 'sheet') {
    body = (
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Object.values(round.boxesByPlayerId).filter((b) => !b.empty).map((box) => <MysteryBoxStage key={box.caption} box={box} />)}
      </div>
    );
  } else {
    const box = round.boxesByPlayerId[truthId];
    body = (
      <div className="relative">
        <MysteryBoxStage box={box} />
        {computeBoxLayout(box.render).map((item) => (
          <span key={item.key} title={item.key} className="absolute h-2 w-2 rounded-full bg-yellow-300" style={{ left: `${item.leftPct}%`, top: `${item.topPct}%` }} />
        ))}
      </div>
    );
  }
  return <main className="min-h-screen bg-[#120038] p-3 text-white" data-pof-preview={view}>{body}</main>;
}
```

- [ ] **Step 4: Dev-only branch in `src/main.jsx`**

At the start of the `try {` block in `bootstrap()`, before the `AuthProvider` import, add:

```jsx
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("pofDevPreview") === "boxonfire") {
      const { default: BoxOnFireDevPreview } = await import("./features/rounds/boxOnFire/BoxOnFireDevPreview.jsx");
      const view = new URLSearchParams(window.location.search).get("view") || "reveal-truth";
      ReactDOM.createRoot(rootElement).render(<BoxOnFireDevPreview view={view} />);
      return;
    }
```

- [ ] **Step 5: Run the test**

Run: `node --test tests/rounds/boxOnFire/devPreview.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 6: Headless Chrome checks at 390 px and 1280 px**

```bash
npm run dev -- --port 5173 --strictPort > /tmp/pof-vite.log 2>&1 &
VITE_PID=$!
sleep 4
CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser)
mkdir -p /tmp/pof-box-qa
for view in reveal-truth reveal-liar gallery sheet anchors; do
  for size in 390,844 1280,900; do
    url="http://localhost:5173/?pofDevPreview=boxonfire&view=$view"
    "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=$size --virtual-time-budget=5000 --screenshot=/tmp/pof-box-qa/$view-${size%,*}.png "$url"
    printf '%s %s ' "$view" "${size%,*}"
    "$CHROME" --headless=new --disable-gpu --window-size=$size --virtual-time-budget=5000 --dump-dom "$url" | grep -o 'data-pof-overflow="[a-z]*"'
  done
done
```

Expected: 10 lines, each ending in `data-pof-overflow="no"`, and 10 PNGs in `/tmp/pof-box-qa/`. Open every PNG and check that layers sit on their anchors, nothing is cut off, buttons are fully visible at 390 px, and the truth and liar reveals share the same frame and buttons. Screenshots stay out of the repo.

- [ ] **Step 7: Expo WebView check**

The Expo shell (`App.js`) is a `react-native-webview` pointed at `EXPO_PUBLIC_GAME_URL` (Android default `http://10.0.2.2:5173`), so it runs this same web bundle. Run the harness with an Android System WebView user agent, then scan for APIs older WebViews lack:

```bash
UA="Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36"
for view in reveal-truth gallery; do
  url="http://localhost:5173/?pofDevPreview=boxonfire&view=$view"
  "$CHROME" --headless=new --disable-gpu --user-agent="$UA" --window-size=390,844 --virtual-time-budget=5000 --screenshot=/tmp/pof-box-qa/webview-$view.png "$url"
  "$CHROME" --headless=new --disable-gpu --user-agent="$UA" --window-size=390,844 --virtual-time-budget=5000 --dump-dom "$url" | grep -o 'data-pof-overflow="[a-z]*"'
done
kill $VITE_PID
rg -n "structuredClone|\.at\(|:has\(" src/rounds/boxOnFire src/features/rounds/boxOnFire || echo "no risky APIs"
```

Expected: `data-pof-overflow="no"` twice, screenshots matching the desktop-UA ones, and `no risky APIs`. CSS `aspect-ratio` needs WebView 88+, which current Android System WebView meets. A real-device APK smoke test needs `.github/workflows/android-debug-apk.yml`, which only runs after a push, so it is a post-approval step (Task 20, Step 4).

- [ ] **Step 8: Commit**

```bash
git add src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx src/main.jsx tests/rounds/boxOnFire/devPreview.test.mjs
git commit -m "test(box-on-fire): add dev preview harness for headless layout checks"
```

### Task 20: PR 1 verification, code review, dist refresh, local commits, stop

**Files:**
- Modify: `dist/` (rebuilt)

- [ ] **Step 1: Full verification (superpowers:verification-before-completion)**

```bash
npm test
npm run test:server
npm run dlc:lint-picture-manifests
npm run dlc:lint-mashup-layers
npx vite build
rg -l "pofDevPreview|BoxOnFireDevPreview" dist/ || echo "dev harness not in production build"
git status --short
```

Expected: all tests PASS (baseline count plus about 80 new tests; record the exact numbers); picture lint OK (packs unchanged); `[lintMashupLayerManifests] OK (0 manifests)`; build succeeds; `dev harness not in production build`; only intended files changed. If `rg` finds the harness in `dist/`, the `import.meta.env.DEV` guard isn't being stripped; fix that before going on.

- [ ] **Step 2: Refresh dist and commit**

```bash
git add dist
git commit -m "chore(dist): rebuild for Box on Fire engine (round hidden until layers ship)"
```

- [ ] **Step 3: Request code review (superpowers:requesting-code-review)**

Dispatch the code-reviewer subagent with the spec path, this plan's path, `git diff main...cursor/box-on-fire-v1 --stat`, and these focus points: liar parity (no timing, sound or markup differences), the secret liar count online (snapshot fields), never-repeat id hygiene (no combo ids recorded), licensing lint strictness, `App.jsx` edits limited to small branches, and Hot Seat (online and pass-the-phone) behaving exactly as before. Handle findings with superpowers:receiving-code-review: for each accepted finding write a failing test, fix it, and commit as `fix(box-on-fire): <finding>`. Re-run Step 1 afterwards.

- [ ] **Step 4: Stop for approval**

`git log --oneline main..cursor/box-on-fire-v1` should show about 21 local commits plus any review fixes. Do NOT push, open a PR or deploy. Report to Jubba: branch, commit list, test counts, screenshot paths, review findings and fixes, and that the round stays hidden until PR 2. Only after Jubba approves the push: push, open the PR, let `.github/workflows/android-debug-apk.yml` build the debug APK, and confirm on Android that nothing changed for players.

---

# PR 2: `cursor/box-on-fire-content-v1`

Starts from `main` after PR 1 merges: `git checkout main && git pull --ff-only && git checkout -b cursor/box-on-fire-content-v1`. One pack per PR, as in `docs/picture-rights/WAVE_PLAYBOOK.md`.

## Starter layer set: `mashup-core-v1`

That's 96 image layers plus 6 code tints, 102 layers in all. It clears the launch minimums (background 4, container 6, subject 12, headwear 6, held 6) with room for 12-player lobbies, where 11 truth boxes need 11 different subjects.

| Slot | Count | Sourcing | Examples |
|---|---|---|---|
| Subject | 30 | Mostly Wikimedia Commons CC0/PD and Smithsonian Open Access CC0 objects (animal figurines, toys, vintage robots, garden ornaments), with backgrounds removed locally; up to 8 POF-original SVGs to fill gaps | dinosaur, penguin, octopus, robot, garden gnome, sloth, goose, flamingo, tortoise, snowman |
| Container | 20 | About half POF-original SVG (flat, with a separate front rim layer), half Commons CC0/PD or Pixabay/Pexels cut-outs | bowl of custard, bathtub, shopping trolley, teacup, wellington boot, wheelbarrow |
| Headwear | 20 | About half POF-original SVG, half free cut-outs | top hat, crown, traffic cone, party hat, tea cosy, sun hat, knitted bobble hat |
| Held | 20 | About half POF-original SVG, half free cut-outs | trumpet, rubber duck, balloon, baguette, watering can, kite, umbrella |
| Background | 12 | NASA (public domain) plus Commons CC0/PD, Pexels and Pixabay scenes with no people, logos or signage | the Moon, a beach, a car park, a library, a bowling alley, a snowy forest |
| Tint | 6 | Code (`TINTS`), no files | purple, golden, neon green, pink, blue, silver |

Cost is £0: no paid stock, no AI generation, and no paid background-removal API. Backgrounds are removed with `rembg` run locally (free and open source) or masked by hand in GIMP, and `rightsNotes` records which. Excluded: real people (living or dead), logos, trademarks and brand-shaped products, copyrighted characters, weapons, alcohol, drugs, flags, national or ethnic costume, religious symbols, CC BY-SA and editorial-only sources.

### Task 21: POF-original art rasteriser and free-source layer importer

**Files:**
- Create: `scripts/rasterizeMashupArt.cjs`, `scripts/importMashupLayers.cjs`
- Create: `tools/mashup-art/svg/.gitkeep`, `tools/mashup-layer-import/README.md`
- Modify: `package.json` (2 scripts), `.gitignore` (1 line)
- Test: `tests/picture/mashupLayerTools.test.mjs`

**Interfaces:**
- `node scripts/rasterizeMashupArt.cjs --in tools/mashup-art/svg --out public/assets/graphic-packs/mashup/mashup-core-v1/layers [--size 768]`: every `*.svg` becomes a transparent PNG whose long side is `--size` (default 768, minimum 512). `<id>-front.svg` becomes `<id>-front.png` at exactly the same pixel size as `<id>.png`.
- `node scripts/importMashupLayers.cjs --spec <spec.json> --out <layersDir> [--dry-run]`: downloads each non-POF entry's `downloadUrl` (https only) with `User-Agent: PantsOnFireLayerImporter/1.0 (contact: repo owner)`, as Wikimedia requires. It writes `layers/<entryId>.raw.<ext>` and `import-attribution.json`, refuses any licence type outside the layer allow-list, and never calls a paid API.
- npm scripts: `"dlc:rasterize-mashup-art": "node scripts/rasterizeMashupArt.cjs"`, `"dlc:import-mashup-layers": "node scripts/importMashupLayers.cjs"`.

- [ ] **Step 1: Write the failing test**

```js
// tests/picture/mashupLayerTools.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const run = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const SVG = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#f500c8"/></svg>`;

test('rasteriser makes transparent PNGs; front layers match the back size', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pof-raster-'));
  const input = path.join(dir, 'svg');
  const output = path.join(dir, 'out');
  mkdirSync(input);
  writeFileSync(path.join(input, 'ct-teacup.svg'), SVG(400, 300));
  writeFileSync(path.join(input, 'ct-teacup-front.svg'), SVG(400, 300));
  const result = run('scripts/rasterizeMashupArt.cjs', ['--in', input, '--out', output, '--size', '768']);
  assert.equal(result.status, 0, result.stderr);
  const back = await sharp(path.join(output, 'ct-teacup.png')).metadata();
  const front = await sharp(path.join(output, 'ct-teacup-front.png')).metadata();
  assert.equal(back.hasAlpha, true);
  assert.equal(Math.max(back.width, back.height), 768);
  assert.deepEqual([front.width, front.height], [back.width, back.height]);
});

test('importer refuses CC BY-SA entries and makes no files on failure', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pof-import-'));
  const spec = path.join(dir, 'spec.json');
  writeFileSync(spec, JSON.stringify({ packId: 'x', entries: [{ entryId: 'hd-thing', downloadUrl: 'https://upload.wikimedia.org/x.png', source: { licenseType: 'cc-by-sa' } }] }));
  const result = run('scripts/importMashupLayers.cjs', ['--spec', spec, '--out', path.join(dir, 'layers'), '--dry-run']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /hd-thing: licenseType "cc-by-sa" is not allowed/);
  assert.equal(existsSync(path.join(dir, 'layers')), false);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/picture/mashupLayerTools.test.mjs`
Expected: FAIL with `Cannot find module .../scripts/rasterizeMashupArt.cjs`.

- [ ] **Step 3: Implement**

```js
#!/usr/bin/env node
// scripts/rasterizeMashupArt.cjs
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

async function main() {
  const input = path.resolve(arg('--in', 'tools/mashup-art/svg'));
  const output = path.resolve(arg('--out', 'public/assets/graphic-packs/mashup/mashup-core-v1/layers'));
  const size = Math.max(512, Number(arg('--size', '768')) || 768);
  fs.mkdirSync(output, { recursive: true });
  const files = fs.readdirSync(input).filter((f) => f.endsWith('.svg')).sort();
  const dims = {};
  for (const file of files.filter((f) => !f.endsWith('-front.svg'))) {
    const id = path.basename(file, '.svg');
    const meta = await sharp(path.join(input, file), { density: 300 }).metadata();
    const scale = size / Math.max(meta.width, meta.height);
    dims[id] = { width: Math.round(meta.width * scale), height: Math.round(meta.height * scale) };
    await sharp(path.join(input, file), { density: 300 })
      .resize(dims[id].width, dims[id].height)
      .png({ compressionLevel: 9 })
      .toFile(path.join(output, `${id}.png`));
    console.log(`[rasterizeMashupArt] ${id}.png ${dims[id].width}x${dims[id].height}`);
  }
  for (const file of files.filter((f) => f.endsWith('-front.svg'))) {
    const id = path.basename(file, '-front.svg');
    if (!dims[id]) {
      console.error(`[rasterizeMashupArt] ${file} has no matching ${id}.svg`);
      process.exitCode = 1;
      continue;
    }
    await sharp(path.join(input, file), { density: 300 })
      .resize(dims[id].width, dims[id].height, { fit: 'fill' })
      .png({ compressionLevel: 9 })
      .toFile(path.join(output, `${id}-front.png`));
    console.log(`[rasterizeMashupArt] ${id}-front.png`);
  }
}

main().catch((error) => {
  console.error(`[rasterizeMashupArt] ${error.message}`);
  process.exit(1);
});
```

```js
#!/usr/bin/env node
// scripts/importMashupLayers.cjs
const fs = require('fs');
const path = require('path');

const ALLOWED = ['cc0', 'public-domain', 'cc-by', 'pexels', 'pixabay', 'unsplash', 'nasa', 'smithsonian-cc0'];
const USER_AGENT = 'PantsOnFireLayerImporter/1.0 (contact: repo owner)';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

async function main() {
  const spec = JSON.parse(fs.readFileSync(path.resolve(arg('--spec', '')), 'utf8'));
  const output = path.resolve(arg('--out', ''));
  const external = (spec.entries || []).filter((entry) => entry?.source?.licenseType !== 'pof-original');
  const problems = [];
  for (const entry of external) {
    if (!ALLOWED.includes(entry.source?.licenseType)) problems.push(`${entry.entryId}: licenseType "${entry.source?.licenseType}" is not allowed for mashup layers`);
    if (!/^https:\/\//.test(String(entry.downloadUrl || ''))) problems.push(`${entry.entryId}: downloadUrl must be https`);
  }
  if (problems.length) {
    problems.forEach((problem) => console.error(`[importMashupLayers] ${problem}`));
    process.exit(1);
  }
  if (process.argv.includes('--dry-run')) {
    console.log(`[importMashupLayers] dry run OK (${external.length} downloads)`);
    return;
  }
  fs.mkdirSync(output, { recursive: true });
  const attribution = [];
  for (const entry of external) {
    const response = await fetch(entry.downloadUrl, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) throw new Error(`${entry.entryId}: HTTP ${response.status}`);
    const ext = path.extname(new URL(entry.downloadUrl).pathname).toLowerCase() || '.png';
    const file = path.join(output, `${entry.entryId}.raw${ext}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    attribution.push({ entryId: entry.entryId, downloadUrl: entry.downloadUrl, source: entry.source, downloadedAt: new Date().toISOString() });
    console.log(`[importMashupLayers] ${entry.entryId} -> ${path.basename(file)}`);
  }
  fs.writeFileSync(path.join(path.dirname(output), 'import-attribution.json'), `${JSON.stringify(attribution, null, 2)}\n`);
}

main().catch((error) => {
  console.error(`[importMashupLayers] ${error.message}`);
  process.exit(1);
});
```

Add to `.gitignore`: `public/assets/graphic-packs/mashup/**/layers/*.raw.*` (raw downloads are never committed; Task 22 turns them into the final `<entryId>.png`). Add the two npm scripts after `dlc:sync-mashup-layers`. Write `tools/mashup-layer-import/README.md` with the spec format: `{ packId, entries: [{ entryId, downloadUrl, source: { ...full manifest source block } }] }`.

- [ ] **Step 4: Run it to see it pass**

Run: `node --test tests/picture/mashupLayerTools.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add scripts/rasterizeMashupArt.cjs scripts/importMashupLayers.cjs tools/mashup-art/svg/.gitkeep tools/mashup-layer-import/README.md package.json .gitignore tests/picture/mashupLayerTools.test.mjs
git commit -m "feat(box-on-fire): add POF art rasteriser and free-source layer importer"
```

### Task 22: Source, review and anchor the `mashup-core-v1` pack, plus playbook

**Files:**
- Create: `tools/mashup-art/svg/*.svg` (POF-original art, about 40 files including `-front` rims)
- Create: `tools/mashup-layer-import/mashup-core-v1.spec.json`
- Create: `public/assets/graphic-packs/mashup/mashup-core-v1/manifest.json`, `import-attribution.json`, `layers/*`
- Create: `docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md`
- Modify: `src/data/generatedMashupLayerManifests.js` (sync output)
- Test: `tests/picture/mashupCorePack.test.mjs`

- [ ] **Step 1: Write the failing pack test**

```js
// tests/picture/mashupCorePack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MASHUP_LAYER_MANIFESTS } from '../../src/data/generatedMashupLayerManifests.js';
import { buildLayerPool, isBoxOnFireAvailable } from '../../src/rounds/boxOnFire/layerPool.js';
import { createSeededRng } from '../../src/rounds/boxOnFire/seededRng.js';
import { generateBoxes } from '../../src/rounds/boxOnFire/mashupGenerator.js';

const pack = MASHUP_LAYER_MANIFESTS.find((m) => m.id === 'mashup-core-v1');

test('mashup-core-v1 ships 96 image layers in the planned slot counts', () => {
  assert.ok(pack, 'pack not synced');
  const counts = {};
  for (const entry of pack.entries) counts[entry.slot] = (counts[entry.slot] || 0) + 1;
  assert.deepEqual(counts, { background: 12, container: 20, subject: 30, headwear: 20, held: 20 });
  assert.ok(pack.entries.every((e) => Number.isInteger(e.width) && Number.isInteger(e.height)));
});

test('licences: free or POF-original only, no CC BY-SA, no people', () => {
  const allowed = new Set(['cc0', 'public-domain', 'cc-by', 'pexels', 'pixabay', 'unsplash', 'nasa', 'smithsonian-cc0', 'pof-original']);
  for (const entry of pack.entries) {
    assert.ok(allowed.has(entry.source.licenseType), `${entry.entryId}: ${entry.source.licenseType}`);
    assert.equal(entry.source.subjectRights, 'none');
  }
});

test('the round switches on and survives 12-player lobbies', () => {
  const pool = buildLayerPool(MASHUP_LAYER_MANIFESTS);
  assert.equal(isBoxOnFireAvailable(pool), true);
  const playerIds = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
  for (let seed = 1; seed <= 100; seed += 1) {
    const boxes = generateBoxes({ layers: pool, playerIds, liarIds: ['p1', 'p2'], rng: createSeededRng(seed) });
    const subjects = Object.values(boxes).filter((b) => !b.empty).map((b) => b.layers.subject);
    assert.equal(new Set(subjects).size, 10);
  }
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test tests/picture/mashupCorePack.test.mjs`
Expected: FAIL with `pack not synced`.

- [ ] **Step 3: Write the playbook**

Create `docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md` with these sections, in order:
1. Allowed providers and licence types (the starter-set table above; CC BY-SA is banned for layers).
2. Banned content (the exclusion list above).
3. A per-layer checklist: source page saved, licence URL, contributor, `rightsNotes` saying how the background was removed, and no people, faces, logos, text or watermarks visible.
4. Art rules for POF-original SVGs: flat colours, no text, no brand-like shapes, and no baked-in outline (the runtime sticker filter adds it).
5. Setting anchors with the dev harness (`view=anchors`, `view=sheet`).
6. The commands: `dlc:import-mashup-layers`, `rembg i in.png out.png`, `dlc:rasterize-mashup-art`, `dlc:lint-mashup-layers`, `dlc:sync-mashup-layers`.
7. "One pack per PR, local commit, push only after Jubba approves", matching `WAVE_PLAYBOOK.md`.

- [ ] **Step 4: Produce the layers**

1. Draw the POF-original SVGs in `tools/mashup-art/svg/`: containers with matching `-front.svg` rims, headwear, held props and gap-filling subjects. Run `npm run dlc:rasterize-mashup-art`.
2. Fill `tools/mashup-layer-import/mashup-core-v1.spec.json` with the free-source picks (entryId, downloadUrl, and the full `source` block copied from the source page). Run `npm run dlc:import-mashup-layers -- --spec tools/mashup-layer-import/mashup-core-v1.spec.json --out public/assets/graphic-packs/mashup/mashup-core-v1/layers --dry-run`, then the same command without `--dry-run`.
3. Cut-outs: `rembg i layers/<id>.raw.png layers/<id>.cut.png` (or mask in GIMP), then trim and resize: `node -e "require('sharp')('layers/<id>.cut.png').trim().resize(768,768,{fit:'inside'}).png({compressionLevel:9}).toFile('layers/<id>.png')"`. Backgrounds: `node -e "require('sharp')('layers/<id>.raw.jpg').resize(1600).jpeg({quality:80}).toFile('layers/<id>.jpg')"`. Delete the `.raw.*` and `.cut.*` intermediates afterwards.
4. Write `manifest.json` (shape in Task 5) with nouns, articles, relations, scene phrases, size classes, tags (`animal`, `hot`, `wet`, `food`, `tiny`), normality scores and first-guess anchors.
5. Set anchors by eye: run `npm run dev`, open `/?pofDevPreview=boxonfire&view=anchors` and `view=sheet`, adjust `anchors`, `seat`, `grip`, `scale`, `heightFrac` and `widthFrac`, re-sync, and repeat until hats sit on heads and subjects sit inside containers.
6. Content review: open every layer at 100% and confirm there are no people, faces, logos, text, watermarks or brand shapes. Remove anything doubtful and replace it with POF-original art.

- [ ] **Step 5: Lint, sync and run the pack test**

```bash
npm run dlc:lint-mashup-layers
npm run dlc:sync-mashup-layers
node --test tests/picture/mashupCorePack.test.mjs
```

Expected: `[lintMashupLayerManifests] OK (1 manifests)`, `[syncMashupLayerManifests] Wrote ... (1 manifests)`, then PASS (3 tests).

- [ ] **Step 6: Commit (inputs first, then the pack)**

```bash
git add tools/mashup-art/svg tools/mashup-layer-import/mashup-core-v1.spec.json docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md
git commit -m "docs(box-on-fire): add mashup layer playbook and POF-original source art"
git add public/assets/graphic-packs/mashup/mashup-core-v1 src/data/generatedMashupLayerManifests.js tests/picture/mashupCorePack.test.mjs
git commit -m "feat(box-on-fire): add mashup-core-v1 launch layer pack (96 layers + 6 tints)"
```

### Task 23: Content verification, live-flow QA, dist refresh, stop

- [ ] **Step 1: Automated verification**

```bash
npm test
npm run dlc:lint-picture-manifests
npm run dlc:lint-mashup-layers
npx vite build
du -sh public/assets/graphic-packs/mashup/mashup-core-v1
```

Expected: everything PASS (the Task 8 test now asserts `ROUND_TYPES.boxonfire.passThePhoneReady === true`); build OK; pack size under about 15 MB (recompress if it's larger).

- [ ] **Step 2: Headless Chrome with real layers**

Re-run Task 19 Steps 6 and 7; the harness now uses the real pool. Expected: `data-pof-overflow="no"` for all 12 runs. Review the screenshots for anchor quality and for a consistent style between photo and vector layers.

- [ ] **Step 3: Manual flow QA (local only)**

- Pass-the-phone with 3 and 8 players at 390 px and 1280 px: reveal parity (open a truth box and a liar box side by side: same timing and buttons, no sound difference), the declare order panel, a single vote, the liar reveal, the gallery with real pictures, and Settings credits listing any CC BY layers.
- Online: run `npm run lobby:server`, with two browser profiles plus a private window. The host picks "Box on Fire only". Check each device sees only its own box, and the network tab shows no `boxesByPlayerId` or `boxSeed` in snapshots before `liar-reveal`. Check the gallery appears after voting. With 4 players, have the liar leave mid-discussion and confirm "The liar fled the scene!" appears with no points awarded.

- [ ] **Step 4: Code review, dist, local commits, stop**

Run superpowers:requesting-code-review on `git diff main...cursor/box-on-fire-content-v1`, focusing on licence metadata accuracy, banned content, anchor quality and pack size. Fix findings test-first. Then:

```bash
npx vite build
git add dist
git commit -m "chore(dist): rebuild with mashup-core-v1 layers"
git log --oneline main..cursor/box-on-fire-content-v1
```

Do NOT push. Report to Jubba with the screenshots and the commit list, and wait for push approval. After approval: push, open the PR, run the Android debug APK workflow and play one pass-the-phone Box on Fire round in the APK.

---

## Self-review

- **Spec coverage:**

  | Requirement | Tasks |
  |---|---|
  | Seeded generator shared by web and server | 2, 9–12, 14 |
  | Layer manifest, lint and Settings credits | 5–7 |
  | Starter pack with counts and sourcing | PR 2 table, 21–22 |
  | Never-repeat per layer | 3, 10, 12, 14, 18 |
  | Liar assignment with the secret 1–2 count | 11, 14, 16, 17 |
  | Leaver fix | 15 |
  | Reveal parity with empty boxes and no crackle | 4, 16, 17 |
  | Discussion declare order | 16, 17 |
  | Single vote reusing scoring | scoring code unchanged; flows checked in 14 and 17 |
  | Results with real pictures | 16, 17 |
  | Online round-type switch and host setting | 14, 18 |
  | Expo WebView and headless Chrome at 390 px and 1280 px | 19, 23 |
  | `npm test`, lint, `npx vite build` and `dist/` refresh | 20, 23 |
  | Branches, code review, verification and the local-commit stop | 1, 20, 23 |

- **Placeholders:** none. Two steps need judgement, and both are spelled out: Task 10's overlap threshold (with the exact change to try first) and Task 22's content production (manual sourcing and anchoring, with exact commands and acceptance tests).
- **Type consistency:**
  - Pool layers carry `id = historyId`, which is the key `pickPrompt` uses.
  - Boxes carry `layers` (entryIds), `render` (draw data) and `layerHistoryIds`.
  - The app and the server both call `buildBoxOnFireRound` and only add round metadata.
- **Known limits:**
  - `App.jsx` edits are covered by source guards and the harness, not component tests.
  - The leaver fix covers Box on Fire only.
  - Online "close box" keeps the existing per-index behaviour of `handleAdvanceReveal`.

## Pre-flight check (done 30 Nov 2026, outside the repo)

I extracted the plan's code blocks into a scratch folder (`/workspace/pof-plancheck`, not the repo) along with the real `src/prompts/*`, `src/data/roundTypes.js` and `scripts/lib/pictureManifestLicense.cjs`, then ran the tests on Node 24:

- Tasks 2–4 and 8–13 (pure engine, including the 200-game simulation): 50/50 pass. The 12-player overlap rate is 0.00%.
- Tasks 5, 6, 16, 19 and 21 (lint, CLI, SSR parity, DEV harness, raster/import tools with sharp, React 19 and esbuild): 20/21 pass. The one failure is the `src/main.jsx` guard, which needs the real repo file.
- Fixed during the check: React 19's `renderToStaticMarkup` puts `<link rel="preload" as="image">` tags in front of `<img>` markup, so `tests/helpers/renderJsx.mjs` now strips them.
- Not run: the server tests (Tasks 14–15) and the App wiring (Tasks 17–18). They edit the real `lobbyStore.js` and `App.jsx`, so they will be proven in-branch.
