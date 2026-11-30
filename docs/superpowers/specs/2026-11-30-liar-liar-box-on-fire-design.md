# Liar Liar, Box on Fire — Design

- **Date:** 30 Nov 2026
- **Status:** Decisions approved by Jubba in the 30 Nov 2026 launch brief. The original file `/workspace/pof-specs/2026-11-30-liar-liar-box-on-fire-design.md` was not on the build machine (`/workspace` is the git checkout). This spec records those decisions and the code contract implemented for the code PR.
- **Round id:** `boxonfire`

## Decisions

| Topic | Decision |
|---|---|
| Content | Layered mashups now. An AI prompt bank is later, not this PR. |
| Liar card | The liar gets an empty box and invents what is inside. |
| Liar count | 1 liar at 3–6 players. At 7–12 players, a secret 40% chance of 2 liars. |
| Votes | One vote each. A second vote does not replace the first. |
| Modes | Pass-the-phone and online use the same deal. |
| Secrecy | The liar count stays off the round payload and off the public snapshot until reveal. At reveal it is `imposterIds.length`. |
| Scoring | Unchanged: correct vote +1, each uncaught liar still seated +2. No new point rules. |
| Leaver bug | A liar who leaves mid-round can still be caught. Leaving counts as caught. Seated liars still need the top vote. |
| Availability | The round stays hidden until at least 3 real layers exist. |
| Dev preview | Fixture layers may load when `import.meta.env.DEV` is true. They stay out of the production client build. |
| Content PR | Tasks 21–23 add real layers. This PR ships an empty layer bank. |

## Round

Truth players all see the same three-layer mashup, joined with ` + `. Liars see an empty string. The card copy for an empty box is “The box is empty. Invent what is inside.”

The round does not use a category. It does not store `liarCount`. `promptKey` is an opaque token, not the layer ids.

If the last outstanding vote belongs to someone who leaves, the server resolves the round from the votes already cast. A departed liar is named on the reveal from `departedPlayers`. `round-type-unavailable` and `vote-already-cast` are HTTP 409 responses, not empty 200 snapshots.

## Layers

A real layer is `{ id, text }` with both fields non-empty and `devOnly` not set. Dev fixtures set `devOnly: true` and live in `src/rounds/boxOnFireDevLayers.js`. Shipped layers live in `src/rounds/boxOnFireLayers.js` and start empty.

The round becomes selectable only when `BOX_ON_FIRE_LAYERS` has at least 3 real layers. Filling that array is the content PR. Do not put placeholder gameplay text in the shipped array.

## Catch rule

`caughtLiarIds` is shared by the local scorer and the lobby scorer.

- A liar still in the player list is caught only when their vote tally is greater than 0 and tied for the most votes.
- A liar who is no longer in the player list is caught. They cannot be voted for, and leaving must not make the round unwinnable.
- Point values for a round where every liar is still seated stay the same as before this change.
