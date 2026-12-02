# Never-Repeat Prompts: Design

- **Date:** 16 Nov 2026
- **Status:** design approved section by section by Jubba in the POF chat; spec awaiting review
- **JubbaWorld item:** `POF-NEVER-REPEAT-PROMPTS`
- **Sub-project:** 1 of 2. Sub-project 2, "all round types online", follows separately.

## Problem

Prompts repeat too often. The current behaviour (repo `main` at `3a39254`):

- **Local play** skips only the last 4 prompts (`recentPromptKeys.slice(-4)` in `src/App.jsx`). History resets every game.
- **Online** skips only the last 6 (`MAX_RECENT_PROMPT_KEYS = 6` in `server/storage/lobbyStore.js`), and draws from 20 hardcoded Hot Seat prompts instead of the real packs.
- Both fall back to the full pool when exhausted.

## Goals

1. Prompts stay fresh across all games on a device, not just within one game.
2. Online lobbies use the same full prompt pool as local play. Browser joiners get the same prompts as the app; they can join but not start games.
3. Online lobbies respect the combined history of everyone in the lobby.
4. Newly added prompts, including DLC, surface more often without crowding out everything else.

## Non-goals

- Account-wide or cross-device history. This is deferred until accounts (RevenueCat or Supabase) are in common use.
- Bringing every round type online. That's sub-project 2, which builds on this one.
- Server-side storage of history.

## Decisions (all from Jubba, 16 Nov 2026)

| Topic | Decision |
|---|---|
| Scope | History is kept per device across all games. Online lobbies use the combined history of everyone in the lobby. |
| New or unseen prompts | Mixed in with seen ones, but weighted higher. They're not served exclusively. |
| Recent block | Prompts seen in the last 2 games are never picked. |
| Lobby history | Everyone in the lobby's history counts. |
| Online pool | Browser joiners get the same full pool as the app. |
| Approach | A shared picker module with device-held history (chosen over server-held history and a quick patch). |

## Design

### 1. Picker module (shared)

This is a new, framework-free module, for example `src/prompts/promptPicker.js`. Both the React app and the Express lobby server import it.

- **Prompt ID:** a stable ID made from the pack ID and a normalised hash of the prompt text, so history survives app updates and reordering.
- **Input:** the eligible pool (from `src/data/packs/*/promptRoundData.js` and `src/data/specialRoundPromptPools.js`, filtered by theme, round type and owned DLC), a seen-history (prompt ID mapped to the game index and timestamp it was last seen), the current game index, and an RNG for deterministic tests.
- **Rules:**
  1. Exclude prompts seen within the last `BLOCK_GAMES = 2` games.
  2. Weight the remainder so unseen prompts get `UNSEEN_WEIGHT = 3` and seen prompts get 1. Both values are tunable constants.
  3. Make a weighted random pick.
  4. If every prompt is excluded, pick the one seen longest ago. The picker never returns nothing for a non-empty pool.
- **History store:** device local storage, under a versioned key. It's capped at around 5,000 entries, with the oldest evicted first. Old-format history is ignored, not migrated.
- **App integration:** replace the inline selection logic in `src/App.jsx` (the `recentPromptKeys` handling, around line 1045 and line 9064) with calls to the module. Record each prompt as seen when its round is played.

### 2. Online lobbies

- **On join:** the client sends its seen prompt IDs as a compact list of IDs only, with no personal data. A missing or empty history means "seen nothing".
- **Merge:** the server keeps the union of histories for the lobby. A prompt counts as unseen only if nobody in the lobby has seen it. The 2-game block applies if any player saw it in their last 2 games.
- **Picking:** the lobby server runs the same picker module over the same pack files.
- **Recording:** after each round every client records the prompt locally. Late joiners are merged in from their next round.
- **Clean-up:** remove the 20 hardcoded online prompts and the `MAX_RECENT_PROMPT_KEYS` logic in `server/storage/lobbyStore.js`.
- **Limits:** validate payload size and ID format on the server, and drop malformed IDs silently.

### 3. Error handling

- Corrupt local storage resets history to empty and logs a warning. The game always continues.
- An unknown prompt ID (for example from a removed pack) is ignored.
- An empty eligible pool is treated the same as today's behaviour (no prompt available), and the picker never throws.

## Testing (test-driven development, tests first)

- **Unit tests for the picker:**
  - The block window is respected.
  - Over many seeded picks, unseen prompts come up about 3 times as often as seen ones, within a tolerance.
  - The fallback works with a tiny pool.
  - The history cap and eviction hold.
  - Prompt IDs stay stable across pool reordering.
- **Unit tests for the lobby merge:** union semantics, the block applying across players, a late joiner, an empty history, and a malformed payload.
- **Simulation:** 200 simulated games. No repeat falls inside the block window, and pool coverage is reported.
- **Integration:** two browser clients join a lobby and receive pack prompts, not the legacy 20.

## Rollout

- All work goes on a feature branch, with a pull request for Jubba's review. No merge, push to `main`, or deploy without his explicit approval.
- Development runs in a Cursor cloud agent following Superpowers (writing-plans, test-driven-development, verification-before-completion), and returns evidence: test output and simulation results.

## Open items

- `UNSEEN_WEIGHT` and `BLOCK_GAMES` are starting values to tune after playtesting.
- Whether the server can import the ESM pack files directly or needs a build step will be confirmed during planning.
