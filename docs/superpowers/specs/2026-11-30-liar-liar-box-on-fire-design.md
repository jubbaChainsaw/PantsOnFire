# Liar Liar, Box on Fire: Design

- **Date:** 30 Nov 2026
- **Status:** APPROVED by Jubba on 30 Nov 2026 (18:22 Europe/London), including answers to the open questions. Nothing is built yet; the implementation plan is `2026-11-30-liar-liar-box-on-fire-implementation-plan.md`.
- **Round type id:** `boxonfire`
- **Repo baseline:** `jubbaChainsaw/PantsOnFire` `main` at `e160920` (Wave 4 merge), read-only review
- **Intended repo path once approved:** `docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md`

## 1. Goal

A new round where every player opens their own private "mystery box". Truth-tellers see a random, weird mashup picture (for example a dinosaur standing in a bowl of custard wearing a top hat) and must describe it. The liar opens an empty box and must invent their contents on the spot. The room questions everyone and votes for the liar.

Success means:

1. Every player's box is different in every round, and boxes rarely feel repeated across games.
2. The liar can't be spotted from the device (timing, sound, or animation) in either mode.
3. All picture content is free-licensed or POF-original, with credits in Settings.
4. It works in pass-the-phone, the online lobby, and the Expo shell.

## 2. Decisions (Jubba, 30 Nov 2026, all approved)

| Topic | Decision |
|---|---|
| Pictures | Start with layered in-game mashups built from free-source cut-out layers. An AI picture bank is a later phase and needs Jubba's approval for any spend. |
| Liar's box | Empty. The liar sees no picture and invents everything. |
| Liar count | One liar normally, sometimes two in bigger lobbies. |
| Name | "Liar Liar, Box on Fire". Never "Box of Lies" (Jimmy Fallon's segment). |
| Voting (approved 30 Nov) | Keep ONE vote for the liar per player, reusing the existing voting screen, server vote endpoint and scoring. No per-player Truth/Lie board. |
| Online scope (approved 30 Nov) | Build pass-the-phone AND the online lobby in the same build: server round-type switch plus a host setting to include the round. |
| Liar count secrecy (approved 30 Nov) | In 7+ player lobbies the exact number of empty boxes stays SECRET until the liar reveal; players only get the "might be more than one empty box" hint. |

## 3. What the repo does today (basis for this design)

- **Round types** are plain data in `src/data/roundTypes.js` (`ROUND_TYPES`, `PASS_THE_PHONE_ROUND_TYPES`). Adding an entry with `passThePhoneReady: true` puts it in the local random rotation.
- **Local rounds** are built by `buildLocalRound` in `src/App.jsx` (line 960). Liars are `shuffle(players).slice(0, max(1, min(liarCount, players.length - 1)))` (line 1055). Per-player content goes in `promptsByPlayerId` and `mediaByPlayerId`.
- **Liar count (local)** is a host setting: `liarCount` state (line 7623), clamped to `1..floor(players/2)` (lines 4143 and 8696).
- **Phases** (local screens and server `normalizeRoundPhase` / `getNextRoundPhase` in `server/storage/lobbyStore.js` lines 267–286): `host-intro → reveal → discussion → voting → liar-reveal → results`. There is no discussion timer; the discussion ends on a button.
- **Reveal** is `RevealScreen` (`src/App.jsx` line 4690): "Pass the phone to X", tap, 3-2-1 countdown, card flip. The liar's card glows and plays a looping fire-crackle sound (lines 4779–4786). That sound is audible to the whole table, so it is a tell this round must not have.
- **Scoring** is `calculateRoundResolutionLocal` (`src/App.jsx` line 1158) and `scoreRoundServer` (`lobbyStore.js` line 201): +1 for voting for a liar; +2 to each liar if the liars are not all caught (caught means every liar is tied on the top vote count).
- **Online** builds Hot Seat rounds only. `buildAuthoritativeRound` (`lobbyStore.js` line 320) hardcodes `roundTypeId: 'prompt'` and exactly 1 liar. `toPublicRound` (line 384) strips private fields until `liar-reveal`; `toPrivateRoundForPlayer` (line 412) serves each player only their own prompt and media, and returns nothing if the player's prompt is empty. PR #114 says plainly: "Online is still Hot Seat only."
- **Never-repeat (PR #114)**: `src/prompts/promptId.js` (IDs `pack:8hex`, FNV-1a), `promptPicker.js` (`BLOCK_GAMES = 2`, `UNSEEN_WEIGHT = 3`, falls back to the oldest), `promptHistoryStore.js` (device history, capped at 5,000 entries with oldest evicted), and `lobbyHistoryMerge.js` (lobby union of ID-only payloads). Rounds record `round.promptKey` (`App.jsx` lines 8639, 8777, 9096; server `sessionPromptIds`).
- **Picture licensing**: `scripts/lib/pictureManifestLicense.cjs` (`collectSourceProblems`, `lintManifest`, allowed providers and licence types, denylist, 8–800 KB size), `scripts/lintPictureDlcManifests.cjs` (walks `public/assets/graphic-packs/picture/**/manifest.json`), and `src/data/pictureLicenseCredits.js` (`buildSettingsCreditItems`, used by Settings at `App.jsx` line 7169). Manifests are main/imposter pairs with `sourceMain` and `sourceImposter`, and `category` must be `picture`.
- **Expo shell** (`App.js`) is a WebView of the web game. Anything that works in the mobile browser works there.

## 4. Approaches considered

1. **Layered DOM mashups from a layer manifest (recommended).** Cut-out PNG layers stacked with CSS transforms on a fixed stage. It's free, combinations are practically endless, layers are reused, licensing is per layer, and it works in the WebView and in both modes.
2. **Server-side composited JPEGs (sharp).** Gives one image per box, but costs server CPU per round, doesn't work offline in pass-the-phone, and adds a cache to manage.
3. **Pre-made picture bank (AI or hand-made).** Highest image quality, but it costs money, runs out, and AI licensing needs Jubba's approval. This becomes the future phase (section 16).

## 5. Player experience

### Pass-the-phone

1. **Host intro**: the host stinger and three instruction lines (new `boxonfire` branches in `getInstructionHostLines`, `getRoundRuleText` and `getHostExamplePrompts`). When two liars are possible, the host adds: "Careful: there might be more than one empty box tonight."
2. **Reveal, per player**: "Pass the phone to Sam". Sam taps "Open my box", sees the existing 3-2-1 countdown, then the box lid flips open.
   - **Truth-teller**: the mashup picture plus a one-line caption ("A purple dinosaur standing in a bowl of custard, wearing a top hat, on the Moon").
   - **Liar**: the same box art, opened, empty inside, with "Your box is EMPTY. Make up what's inside: weird, specific, confident."
   - Both see the same "Close box" button, enabled after the same minimum of 6 seconds. There's no fire glow or crackle for the liar. Then it's "Pass to the next player".
3. **Discussion**: the screen shows a random **declaration order** (every player, liar in any position). Each player says out loud what was in their box, then the room asks questions freely ("What colour was the hat?", "Was the custard lumpy?"). Then "Finish discussion and vote".
4. **Voting**: the existing `VotingScreen`, one accusation per player.
5. **Liar reveal**: the existing `LiarRevealScreen` ("The Liar was……" / "The Liars are……").
6. **Results**: a **box gallery** with every player's real box and caption. The liar's tile shows the empty box stamped "EMPTY: made it all up". Score changes use the existing breakdown.

### Online lobby

The flow is the same, except each player taps "Reveal my box" on their own device (`RevealScreen` already handles `onlineMode` and the private prompt). The box comes from the private round endpoint (`GET /api/lobbies/:code/round/private`). Declarations happen over voice party or in person. Phase advance and votes use the existing endpoints.

### Expo shell

There's no native work. Layers render as stacked `<img>` elements in the WebView. The QA check is that a round runs in the Android debug APK (the `android-debug-apk.yml` workflow exists).

## 6. Roles and liar assignment

Add a pure helper, `src/rounds/boxOnFire/pickBoxLiarCount.js`:

- **3–6 players**: always 1 liar.
- **7–12 players**: 2 liars with probability `TWO_LIAR_CHANCE = 0.4`, otherwise 1.
- **Host override (local)**: if the host has set `liarCount` to 2 or more in Setup, use the host's number (the same clamp as today: `1..floor(n/2)`, and never `n - 1` or more).
- **Online**: the server applies the same rule (`MIN_PLAYERS = 3`, `MAX_PLAYERS = 12` in `lobbyStore.js`). Online has no host liar-count setting today, so it uses the auto rule.
- The liars are picked with the existing shuffle-and-slice pattern, through the seeded RNG (section 7.5).
- When 2 liars are possible (7 or more players), the exact count stays hidden until the reveal and the host line hints at it. With 6 or fewer players, there's always exactly 1.

The 7-player threshold keeps at least 5 truth-tellers when there are 2 liars, so the room still has a clear "normal" baseline.

## 7. Mashup generator

### 7.1 Layer slots

| Slot | Required | What it is | Example nouns |
|---|---|---|---|
| `background` | yes | Full-frame scene, drawn first | the Moon, a car park, a beach, a library |
| `container` | yes | What the subject is in or on. A back layer, plus an optional `frontFile` drawn over the subject so it looks *inside* | a bowl of custard, a bathtub, a shopping trolley, a teacup |
| `subject` | yes | Creature or thing with a head and body. Has anchor points | a dinosaur, a penguin, a robot, a garden gnome |
| `headwear` | 1 of the 2 extras is required | Snaps to the subject's `head` anchor | a top hat, a crown, a traffic cone, a party hat |
| `held` | | Snaps to the subject's `hold` anchor | a trumpet, a rubber duck, a balloon, a baguette |
| `tint` | optional | Colour filter on tintable subjects only (CSS `hue-rotate`/`saturate` presets) | purple, golden, neon green |

Draw order: background, container back, subject, headwear, held, container front.

### 7.2 Slot rules

- Every box has background + container + subject + at least one of headwear/held. Each extra has a 70% chance, rerolled if both miss. Tint has a 35% chance on tintable subjects. That gives 3–5 describable items per box: enough detail to question, and hard to invent.
- **Within a round**, no two players share a subject, and any two boxes share at most one layer of any kind.
- **Fit**: each layer has `scaleClass` (`tiny`/`small`/`medium`/`large`). A container must have `holds` that includes the subject's class (a teacup holds `tiny`/`small`; a bathtub holds `small`/`medium`/`large`). Headwear and held items scale to the anchor's `w`.
- **Compatibility**: each layer has `tags` and `incompatibleTags`. The generator rejects a combo if any tag of one layer appears in another's `incompatibleTags`, and retries up to 50 times. If it still fails, it relaxes the optional slots first, then the within-round uniqueness rule, and never throws.

### 7.3 Truth caption (structured)

Each layer carries text: `noun` ("dinosaur"), `article` ("a"), and for containers a `relation` ("standing in", "sitting on", "floating in"). The backgrounds carry `scenePhrase` ("on the Moon"). The generator outputs:

```json
{
  "boxId": "boxonfire:3fa1c2d9",
  "layers": { "background": "bg-moon-01", "container": "ct-custard-bowl", "subject": "sb-dinosaur-01", "headwear": "hw-top-hat", "held": null, "tint": "purple" },
  "truth": { "subject": "purple dinosaur", "relation": "standing in", "container": "bowl of custard", "headwear": "top hat", "held": null, "scene": "on the Moon" },
  "caption": "A purple dinosaur standing in a bowl of custard, wearing a top hat, on the Moon."
}
```

The caption is built by `src/rounds/boxOnFire/mashupCaption.js` (articles, comma and "and" joining, all slots optional except the core three). It is shown to truth-tellers, used as the picture's `alt` text, and shown in the results gallery.

### 7.4 Safety and absurdity guardrails

- **Content rules for layers (checked by lint and review)**: no real people (alive or dead) and no statues of real people; no brand logos or trademarks; no copyrighted characters; no weapons, drugs, alcohol, blood, nudity, religious symbols, flags, or national or ethnic costume.
- **Combo rules (`incompatibleTags`)**: for example, `animal` subjects never go in `hot` containers (no "cooking the penguin"); `food` held items don't pair with containers tagged `bin`; anything that reads as rude when combined is blocked by tag pairs found during review.
- **Adult mode**: layers may be marked `adultOnly`, but launch ships none. The filter mirrors `promptOptions.filter(!adultOnly)` in `buildLocalRound`.
- **Absurdity**: the slots and the random draw supply the weirdness. To stop dull combos ("a cat in a basket"), each layer has `normality` 0–2, and the generator rerolls if the subject, container and extras add up to less than 2.

### 7.5 Seeded randomness

- `src/rounds/boxOnFire/seededRng.js`: a 32-bit PRNG (mulberry32) seeded with an unsigned int.
- Local seed: `crypto.getRandomValues`. Server seed: `node:crypto` `randomInt`. The seed is stored on the round (`round.boxSeed`) so a round can be reproduced exactly in tests and bug reports.
- `generateBoxes({ layers, playerIds, liarIds, history, currentGameIndex, rng, adultMode })` is pure and framework-free, so both `src/App.jsx` and `server/storage/lobbyStore.js` import it, as they do with `promptPicker.js`. The same inputs always give the same output.

### 7.6 Never-repeat integration (PR #114)

- **What repeats is layers, not combos.** Exact combos almost never recur (more than 2 million base combinations), but seeing "the dinosaur" every game would feel stale. So freshness is tracked per layer.
- **Layer IDs**: `makeLayerHistoryId(layerId)` = `box-layer:` + `fnv1a32Hex(layerId)`, using the existing `fnv1a32Hex` from `promptId.js`. It matches `PROMPT_ID_PATTERN` (`^[a-z0-9-]+:[0-9a-f]{8}$`), so `promptHistoryStore.js`, `lobbyHistoryMerge.js` (`sanitizeIdList`) and the lobby join payload accept it unchanged.
- **Picking**: for each slot, the generator draws with the existing `pickPrompt` (pool = eligible layers of that slot with `id = makeLayerHistoryId`, plus the shared `history` and `currentGameIndex`). It removes each pick and repeats for the next player. Layers seen in the last 2 games are excluded while alternatives exist; unseen layers get 3× weight; when a slot is exhausted it falls back to the oldest, so it never returns nothing.
- **Recording**: after the reveal, each device calls `devicePromptHistory.recordSeen()` for every layer ID in its own box. In pass-the-phone, the one device records all boxes. Online, the server adds all the round's layer IDs to `lobby.sessionPromptIds` and `ingestPlayerHistory` (as `startLobby` and `createNextRound` already do for `promptKey`), and each client records its own box's layers.
- **Round key**: each round still sets one `promptKey` = `boxonfire:` + hash of the sorted box IDs, so existing `recordSeen(round.promptKey)` paths keep working. Individual combo IDs are **not** recorded, so they can't push real prompt history out of the 5,000-entry cap. Layer IDs are bounded (about 100 at launch).
- **Exhaustion check**: a 12-player lobby uses 12 subjects per round. With 30 subjects and a 2-game block, round 3 of a game can draw from previously seen subjects, which is the intended fallback. The simulation test (section 13) reports coverage.

## 8. Rendering (UI component)

- New `src/features/rounds/boxOnFire/MysteryBoxStage.jsx`: a fixed 4:3 stage (`aspect-ratio`) with absolutely positioned `<img>` layers. Anchor positions are percentages, so the stage scales to any width. Tint uses CSS `filter`. The `alt` is the caption.
- New `MysteryBox.jsx` wraps the stage in box art (lid flip using the existing `framer-motion`). Its `empty` variant renders the empty interior.
- New `BoxGallery.jsx` for the results.
- Every cut-out layer gets the same white sticker outline and soft drop shadow (CSS `drop-shadow`), so photo cut-outs and flat POF-original art read as one collage style.
- These sit under `src/features/` because `docs/ARCHITECTURE.md` asks for new work to be pulled out of the 384 KB `src/App.jsx`. `App.jsx` only branches to them.
- **Preload to hide timing**: before the first reveal, every box's layers are preloaded (the existing `preloadImageSources` in `App.jsx`). The "Open my box" button stays disabled until the preload finishes, for everyone, so a liar's empty box can't open noticeably faster.

## 9. Data and manifest schema

### 9.1 Layer pack manifest

The new location is `public/assets/graphic-packs/mashup/<packId>/manifest.json`. It is separate from `picture/`, so the existing Flash Frame lint and `validatePictureDlcManifest` (which require `category: "picture"` and main/imposter pairs) are untouched.

```json
{
  "id": "mashup-core-v1",
  "version": 1,
  "label": "Box on Fire core layers",
  "category": "mashup-layers",
  "releaseChannel": "base",
  "enabled": true,
  "basePath": "/assets/graphic-packs/mashup/mashup-core-v1/layers",
  "entries": [
    {
      "entryId": "sb-dinosaur-01",
      "slot": "subject",
      "file": "sb-dinosaur-01.png",
      "noun": "dinosaur",
      "article": "a",
      "scaleClass": "medium",
      "tintable": true,
      "normality": 0,
      "tags": ["animal", "prehistoric"],
      "incompatibleTags": [],
      "anchors": {
        "head": { "x": 0.62, "y": 0.18, "w": 0.22, "rot": -8 },
        "hold": { "x": 0.48, "y": 0.52, "w": 0.18 },
        "base": { "x": 0.5, "y": 0.96, "w": 0.6 }
      },
      "source": {
        "provider": "wikimedia",
        "providerId": "File:Example_dinosaur_cutout.png",
        "contributor": "Example Contributor",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Example_dinosaur_cutout.png",
        "license": "CC0 1.0",
        "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
        "licenseType": "cc0",
        "attributionRequired": false,
        "subjectRights": "none",
        "rightsNotes": "Background removed and resized for POF."
      }
    }
  ]
}
```

The example values above only show the shape; they are not sourced files. Slot-specific fields:

- `container`: `relation`, `holds` (scale classes), `seat` anchor, optional `frontFile`.
- `background`: `scenePhrase`, JPEG/WebP.
- `headwear`/`held`: `pivot` (where the item attaches).

### 9.2 Lint and licence handling

- New `scripts/lib/mashupLayerManifestLicense.cjs` reuses `collectSourceProblems` and `RIGHTS_DENYLIST` from `pictureManifestLicense.cjs` on each `entry.source`, then adds:
  - `slot` must be valid; required text fields for that slot; anchors in the 0–1 range; `scaleClass`/`holds` valid; unique `entryId`.
  - **Files**: `.png` or `.webp` **with an alpha channel** for non-background layers (checked with `sharp` metadata `hasAlpha`; `sharp` is already a dependency). Long side at least 512 px (backgrounds at least 1024 px wide). Size **2–400 KB** for cut-outs and **8–800 KB** for backgrounds, because small cut-outs and flat POF-original art can legitimately fall under the 8 KB Flash Frame minimum.
  - **`cc-by-sa` is rejected for layers** in v1. A mashup is arguably an adaptation, and share-alike on a composite is murky. CC0, public domain, Pixabay, Pexels, NASA, Smithsonian CC0 and CC BY stay allowed.
  - A new provider and licence type, `pof-original`, for in-house art (`attributionRequired: false`, contributor "Pants on Fire").
- New `scripts/lintMashupLayerManifests.cjs` and npm script `dlc:lint-mashup-layers`, run beside `dlc:lint-picture-manifests`.
- New `scripts/syncMashupLayerManifests.cjs` generates `src/data/generatedMashupLayerManifests.js`, mirroring `syncPictureDlcManifests.cjs` and `generatedPictureDlcManifests.js`. Both the app and the server import it.

### 9.3 Credits in Settings

- Extend `buildRequiredPictureCredits` in **both** `src/data/pictureLicenseCredits.js` and `scripts/lib/pictureManifestLicense.cjs` to read `entry.source` as well as `sourceMain`/`sourceImposter` (a 1-line key list change).
- Settings (`App.jsx` line 7169) passes `[...PICTURE_DLC_MANIFESTS, ...MASHUP_LAYER_MANIFESTS]`. CC BY layers then show up as "Box on Fire core layers • CC BY 4.0" with the source link.
- New `docs/picture-rights/MASHUP_LAYER_PLAYBOOK.md`, modelled on `WAVE_PLAYBOOK.md`, covering sourcing, background removal, review, lint and the one-pack-per-PR rule.

### 9.4 Round object additions

These are added to the existing round shape, so the local and server code stay alike:

```js
{
  roundTypeId: 'boxonfire',
  roundTypeName: 'Liar Liar, Box on Fire',
  boxSeed: 123456789,
  declareOrder: ['p3', 'p1', 'p4', 'p2'],
  boxesByPlayerId: { p1: { boxId, layers, truth, caption }, p2: { empty: true } },
  promptsByPlayerId: { p1: '<caption>', p2: 'Your box is EMPTY. Make up what is inside.' },
  imposterIds: ['p2'],
  promptKey: 'boxonfire:9c0e11ab'
}
```

Online, `boxSeed` never leaves the server (it would let a client rebuild every box), and `boxesByPlayerId` and `layerHistoryIds` are stripped from public snapshots until `liar-reveal`, because counting boxes would leak the secret liar count. `promptsByPlayerId` stays non-empty for liars, because `toPrivateRoundForPlayer` returns `null` when a player's prompt is empty.

## 10. Integration points (real files)

| File | Change |
|---|---|
| `src/data/roundTypes.js` | Add `boxonfire` (name, tagline "Open your box. Tell the truth, or set it alight.", `logoSrc: '/assets/images/round-types/boxonfire-logo.svg'`, `passThePhoneReady: true`, `onlineOnly: false`). |
| `src/App.jsx` | Add `boxonfire` to `NO_CATEGORY_SELECTION_ROUND_TYPE_IDS` (line 320); add a `boxonfire` branch in `buildLocalRound` that calls `generateBoxes` and `pickBoxLiarCount`; add the round to `MASCOT_BY_ROUND_TYPE`, `getRoundRuleText`, `getInstructionHostLines` and `getHostExamplePrompts`; in `RevealScreen`, a box variant with no imposter glow or crackle and a fixed minimum dwell; declaration order in `DiscussionScreen`; `BoxGallery` in `ResultsScreen`; record layer IDs; merge credits. |
| `src/rounds/boxOnFire/*` (new, pure) | `seededRng.js`, `mashupGenerator.js`, `mashupCaption.js`, `layerHistoryIds.js`, `pickBoxLiarCount.js`. |
| `src/features/rounds/boxOnFire/*` (new, UI) | `MysteryBoxStage.jsx`, `MysteryBox.jsx`, `BoxGallery.jsx`. |
| `server/storage/lobbyStore.js` | Change `buildAuthoritativeRound` to dispatch by round type (`buildHotSeatRound` / `buildBoxOnFireRound`); add the `settings.roundTypeIds` allow-list in `sanitizeLobbySettings` (known IDs only, default `['prompt']`); strip `boxesByPlayerId` in `toPublicRound` before reveal phases and expose it in `liar-reveal`/`results`; add `box` to `toPrivateRoundForPlayer`; in `removePlayer`, prune boxes and liars (see edge cases). |
| `server/lobbyServer.js` | No new routes. The existing private-round, phase and vote endpoints are enough. |
| `scripts/lib/pictureManifestLicense.cjs`, `src/data/pictureLicenseCredits.js` | Credits read `entry.source`. |
| New scripts | `lintMashupLayerManifests.cjs`, `syncMashupLayerManifests.cjs`, `lib/mashupLayerManifestLicense.cjs`, plus npm scripts. |
| `game-types-edit-sheet.csv` | New `boxonfire` row (flow, rules, stinger style). |
| `exports/host-voice-*` | New host lines through the existing export scripts, only if voice lines are wanted for this round (optional). |

## 11. Scoring

The round reuses the existing rules unchanged in `calculateRoundResolutionLocal` and `scoreRoundServer`:

- +1 to each player who voted for a liar.
- +2 to each liar if the liars are not all caught.
- The same `roundBreakdown` keys (`voteHit`, `liarSurvived`), so `ResultsScreen` needs no scoring changes.

With 2 liars and one vote each, "caught" needs both liars tied on the top vote count. That matches how the game already treats host-set multi-liar rounds. There are no new bonuses in v1.

## 12. Edge cases

- **Liar disconnects or leaves mid-round**: `removePlayer` already prunes votes. For `boxonfire` it also removes the player from `imposterIds` and `boxesByPlayerId`. If no liars remain, the round is marked `voided`, voting is skipped, and the results show "The liar fled the scene!" with no points. Without this, today's logic would leave a ghost liar who can never be caught.
- **Truth-teller leaves**: their box is dropped and play continues. If fewer than `MIN_PLAYERS` (3) remain, the existing end-of-lobby logic applies.
- **Reconnect or resume**: the box is stored server-side on the round, so the private endpoint returns the same box after resume.
- **Small lobby (3 players)**: 1 liar and 2 truth-tellers. The round is still valid but harder for the liar, so the rotation weight stays the same.
- **Two-liar case**: both liars see the same empty-box screen, and neither is told about the other (as in existing multi-liar rounds). The results gallery shows both empty boxes.
- **Layer image fails to load**: the stage shows the caption on a plain card for that player. Sync fails if a manifest file is missing, so this should only happen on network errors.
- **Layer pool exhausted**: `pickPrompt` falls back to the oldest, and within-round uniqueness relaxes last, so the generator never fails.
- **Pass-the-phone peeking**: there's no re-open button for anyone, in either mode, so truth-tellers can't re-check and nobody's behaviour differs.
- **Adult mode**: no effect at launch (no adult layers).

## 13. Testing strategy (TDD, `node --test`)

The new tests go under `tests/rounds/boxOnFire/` and `tests/picture/`, and run with the existing `npm test` glob.

1. **seededRng**: the same seed gives the same sequence; different seeds give different sequences.
2. **Generator determinism**: the same seed and inputs give deeply-equal boxes; a changed seed changes them.
3. **Slot rules**: core slots are always present; at least one extra; tint only on tintable subjects; `holds` and `scaleClass` respected; `incompatibleTags` never co-occur (10,000 seeded draws); adult layers excluded when `adultMode` is false.
4. **Round uniqueness**: no duplicate subjects in a round of 12; any two boxes share at most one layer (relaxed only when the fixture pool is tiny, and that relaxation is asserted).
5. **Caption**: table tests for article choice, joining, and missing optional slots.
6. **Never-repeat**: layer IDs match `PROMPT_ID_PATTERN`; layers seen in the last 2 games are not picked while alternatives exist; unseen layers come up about 3× as often (tolerance); exhausted slots fall back to the oldest; the round `promptKey` is stable for the same boxes; combo IDs are never recorded.
7. **Liar count**: 3–6 players always gives 1; 7–12 gives 2 at about 40% over 2,000 seeded runs (tolerance); a host override is respected; never `n - 1` or more.
8. **Lobby store**: `toPublicRound` hides `boxesByPlayerId` in `host-intro` through `voting` and shows it in `liar-reveal`/`results`; the private view returns the box for a truth-teller and `{ empty: true }` with a non-empty prompt for the liar; a liar leaving voids the round; online uses `roundTypeIds`.
9. **Manifest lint**: a valid fixture passes; failures for missing source, `cc-by-sa`, a denylist hit, anchors out of range, a cut-out with no alpha, and size out of bounds.
10. **Credits**: a CC BY layer appears once in `buildSettingsCreditItems`.
11. **Simulation**: 200 games × 3 box rounds × 12 players reports layer coverage and the repeat rate inside the block window (expected 0 while the pool allows).
12. **Manual QA**: a pass-the-phone run at 390 px and 1280 px; a two-browser online round; the Android debug APK.

## 14. Build order (for the later implementation plan)

1. Pure modules and tests (generator, caption, RNG, IDs, liar count).
2. Layer manifest schema, lint, sync and credits, with a tiny fixture pack.
3. Launch content pack `mashup-core-v1` on its own branch and PR, wave-style.
4. Pass-the-phone UI.
5. Online support (server dispatch and `roundTypeIds`).

This runs on its own branches (`cursor/box-on-fire-*`), separate from the Flash Frame waves. Every push, PR, merge and deploy needs Jubba's approval.

## 15. Launch content

| Slot | Launch count | Example set |
|---|---|---|
| Subject | 30 | dinosaur, penguin, octopus, robot, garden gnome, sloth, goose, snowman, cactus with a face, owl, llama, crab |
| Container | 20 | bowl of custard, bathtub, shopping trolley, teacup, wheelbarrow, paddling pool, giant shoe, cardboard box, hot-air balloon basket, wellington boot |
| Headwear | 20 | top hat, crown, traffic cone, party hat, sun hat, chef's hat, knitted bobble hat, tea cosy, swimming cap, flower crown |
| Held | 20 | trumpet, rubber duck, balloon, baguette, umbrella, feather duster, giant spoon, lollipop, kite, watering can |
| Background | 12 | the Moon (NASA), beach, car park, library, kitchen, jungle, snowfield, supermarket aisle (unbranded), bowling alley, castle courtyard |
| Tint | 6 | purple, golden, neon green, pink, blue, silver |

That's 30 × 20 × 20 × 20 × 12 = 2.88 million base combinations before optional slots and tints.

**Sourcing order**: CC0 and public-domain transparent PNGs on Wikimedia Commons; Smithsonian Open Access CC0 objects (background removed); Pixabay and Pexels cut-outs; NASA for space backgrounds; POF-original art for gaps (especially anchor-friendly subjects). Background removal is done locally with a free open-source tool (for example `rembg`), recorded in `rightsNotes`, and for CC BY in `attributionText` ("background removed, resized"), as the waves did for crops. Every layer is visually reviewed against the content rules in 7.4.

## 16. Out of scope and future phases

- **AI picture bank (future)**: pre-generated whole-scene images, each with the same structured `truth` and caption, stored as a `mashup-ai` pack with `pof-original` (AI-assisted) provenance. The repo already has `fal`/OpenAI generation scripts, so the pipeline has precedent. **Any AI spend needs Jubba's approval first.**
- Typed declarations stored and shown at the reveal.
- A per-player Truth/Lie verdict board (declined for v1 on 30 Nov 2026; single vote kept).
- Bringing the other round types online (never-repeat sub-project 2). Box on Fire is the only non–Hot Seat round added online in this build.
- Host voice lines and SSML exports for this round.

## 17. Approval record

Approved by Jubba on 30 Nov 2026 at 18:22 (Europe/London). His answers to the three open questions are recorded as decisions in section 2: single vote for the liar; pass-the-phone and online in the same build; the liar count stays secret until the reveal in 7+ player lobbies. There are no open questions left.
