# Liar Liar, Box on Fire Implementation Plan

> **For agentic workers:** The original file `/workspace/pof-specs/2026-11-30-liar-liar-box-on-fire-implementation-plan.md` was named in the 30 Nov 2026 launch brief and was not present on the build machine. This plan records Jubba's approved decisions and the code tasks for PR 1. Tasks 21–23 are the content PR and are not part of this branch.

**Goal:** Add round id `boxonfire` (“Liar Liar, Box on Fire”) for pass-the-phone and online, hidden until real layers exist, with the existing score rules and a fix for liars who leave mid-round.

**Architecture:** Pure modules own the mashup deal, the liar roll, and the catch rule. `App.jsx` and `server/storage/lobbyStore.js` call those modules. The shipped layer bank stays empty.

**Tech Stack:** Existing ESM app and `node --test`. No esbuild. No new paid services.

## Global constraints

- Local branch `cursor/box-on-fire-v1` only. Do not push, open a PR, merge, or deploy without Jubba's approval.
- Do not delete existing work. Keep `App.jsx` edits small because `cursor/picture-clues-wave-05` also touches it.
- Dev preview layers must not appear in `npm run build` output.
- Do not add real mashup layers in this PR.
- Scoring numbers stay +1 for a correct vote and +2 when a seated liar is not caught.

## Tasks 1–20 (this PR)

1. Confirm the existing `npm test` suite is green before new behavior.
2. Add a failing test that a departed liar is caught without a vote.
3. Add `src/game/caughtLiars.js` and keep seated catch behavior the same.
4. Use that helper in `calculateRoundResolutionLocal` and `scoreRoundServer`.
5. Add a server test where the only liar leaves and the round can still resolve as caught.
6. Add failing tests for the empty shipped bank, the 40% roll, the empty liar box, and one vote.
7. Add `src/rounds/boxOnFire.js` with the deal and `lockSingleVote`.
8. Add `src/rounds/boxOnFireLayers.js` as an empty frozen array.
9. Add `src/rounds/boxOnFireDevLayers.js` with `devOnly: true` fixtures, including id `pof-dev-box-layer-anchor`.
10. Add `src/rounds/boxOnFireSession.js`. Dev layers do nothing until `armBoxOnFireDevPreview`.
11. Register `boxonfire` on `ROUND_TYPES` with `passThePhoneReady: false` so the default picker list stays unchanged.
12. Offer the round from `getCompatibleRoundTypes` only when the session says it is playable.
13. Build local rounds through `buildBoxOnFireRound`, with no category step.
14. Build online rounds through the same function when `settings.roundTypeId` is `boxonfire`.
15. In production (`NODE_ENV=production`), a box request with no real layers returns `round-type-unavailable`.
16. Return an empty private prompt for the liar instead of treating it as a missing card.
17. Reject a second online vote for this round. Ignore a second local vote as well.
18. Show the empty-box line on the card, and show the liar count only on the results screen.
19. Load dev layers from `App.jsx` only inside `import.meta.env.DEV`.
20. Keep the online round control off the setup screen unless the round is actually offered.

## Tasks 21–23 (later PR — do not do here)

21. Add the first real layer set to `BOX_ON_FIRE_LAYERS`.
22. Add the second real layer set.
23. Add the third real layer set and confirm the round appears in a production build without the dev fixtures.

## Verification

- `npm test`
- `npm run build`
- `dist` must not contain `pof-dev-box-layer-anchor`
