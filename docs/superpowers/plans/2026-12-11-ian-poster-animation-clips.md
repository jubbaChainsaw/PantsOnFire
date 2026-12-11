# Ian Poster Animation Clips Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Play the 21 approved Ian Poster theme intros on game-intro and host-intro, and the 12 between-round stingers when a round is announced, without removing existing placeholders for other themes.

**Architecture:** A pure map in `src/data/ianPosterClips.js` resolves theme names and round ids to `/assets/videos/themes/<slug>-intro.{mp4,webm}` and `/assets/videos/rounds/round-<id>-stinger.{mp4,webm}`. `ThemeHostVisual` uses that intro (WebM first, MP4 fallback, muted, playsInline, autoPlay, loop) only when `useIanPosterIntro` is set and the theme is in the map; every other theme keeps its current talking video and stills. `IanRoundStinger` overlays the host-intro portrait for the active round type, skips on click, on video end/error, or after the clip duration, and shows the burned-in title as text when `prefers-reduced-motion` is set. Cowboys and Gangsters stay selected when unlocked so their own intros can play; themes with no clip still follow the existing alias/fallback path.

**Tech Stack:** React 19, Vite, Node test runner, existing `MultiSourceVideo` WebM-then-MP4 player, `scripts/validateVideoAssets.cjs`.

## Global Constraints

- Do not push to `main`, do not merge, and do not deploy.
- Do not delete existing theme talking-placeholder videos or other theme assets outside the 21 intros.
- New files are silent H.264 MP4 (`+faststart`) plus VP9 WebM, `yuv420p`, 24 fps. Every MP4 must keep its `.webm` sibling.
- Theme intros loop. Round stingers play once, are skippable, and must not block Next/Skip on host-intro.
- Unmapped theme names resolve to `null` so the existing host visual remains.

---

### Task 1: Clip resolution

**Files:**
- Create: `src/data/ianPosterClips.js`
- Create: `src/data/themeSelection.js`
- Test: `tests/client/ianPosterClips.test.mjs`
- Modify: `src/App.jsx` (`normalizeThemeSelection` call sites)
- Modify: `scripts/validateVideoAssets.cjs`

- [x] Write failing tests for all 21 theme intros, slug lookup, unmapped fallback, Cowboys not collapsing onto Cops and Robbers, and all 12 round stingers.
- [x] Run `node --test tests/client/ianPosterClips.test.mjs` and confirm failure.
- [x] Add the map, resolvers, and selection preserve rule. Copy the 66 media files into `public/assets/videos/themes` and `public/assets/videos/rounds`.
- [x] Teach `validateVideoAssets.cjs` to require every literal clip MP4 in `ianPosterClips.js` plus its WebM sibling.

### Task 2: Playback

**Files:**
- Create: `src/lib/prefersReducedMotion.js`
- Create: `src/components/IanRoundStinger.jsx`
- Modify: `src/App.jsx` (`ThemeHostVisual`, `GameIntroScreen`, `HostIntroScreen`)
- Test: `tests/client/ianRoundStinger.test.mjs`

- [x] Write failing render tests: WebM source before MP4, muted, playsInline, autoPlay, no loop on stingers, skip control, reduced-motion title, all 12 round ids.
- [x] Run the test and confirm failure.
- [x] Render the stinger as a skippable overlay on host-intro. Loop the theme intro inside `ThemeHostVisual` when `useIanPosterIntro` is set and a clip exists; otherwise leave the current poster/talking video path unchanged.

### Task 3: Verification

- [x] `node scripts/validateVideoAssets.cjs`
- [x] `npm test`
- [x] `npm run lint:undef` (pre-existing `adultMode` no-undef in `buildLocalRound`; not introduced here)
- [x] `npm run build`
- [x] Open the local game, confirm the Default intro video on game-intro and a round stinger on host-intro, including skip.
