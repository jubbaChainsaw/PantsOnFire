# Picture Clues (Flash Frame) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every Flash Frame image carry verifiable free-source license and attribution metadata, show required credits in the app, remove or replace the existing risky likeness and unlicensed album-cover shots, and then add licensed picture clues for all 50 Hot Seat categories in small, reviewable waves.

**Architecture:** A shared, framework-free license module owns allowed license types, source-block validation, rights denylists, file size/format checks, and credit-item construction. The existing lint CLI and the Settings credits screen both call that module. The existing Pexels/Pixabay importer is extended so every downloaded image writes the new fields automatically; Wikimedia Commons and NASA get API search helpers, while Unsplash and Smithsonian Open Access entries are recorded from a human-verified source URL (no paid stock, no Unsplash API hotlinking). Category content lands as one picture pack per wave, each in its own pull request after Jubba's push approval.

**Tech Stack:** Existing repo at `c404156` on `main`. ESM JavaScript (`"type": "module"`) in `src/`, CommonJS scripts in `scripts/` (`*.cjs`). React Settings UI in `src/App.jsx`. Picture packs under `public/assets/graphic-packs/picture/<pack-id>/manifest.json`. Tests use dependency-free `node --test` via `npm test` (`node --test "tests/**/*.test.mjs"`). Lint is `npm run dlc:lint-picture-manifests`. Sync is `npm run dlc:sync-picture-manifests`. No Jest, Vitest, Playwright, or new paid/native image libraries.

## Global Constraints

- Work only on feature branches. Suggested names: `cursor/picture-clues-foundation` for Tasks 1-8, then `cursor/picture-clues-wave-01` through `cursor/picture-clues-wave-12` for content. Open a pull request for Jubba's review. Do not push, merge, or deploy without Jubba's explicit approval.
- Follow TDD: write a failing test, run it and see it fail, write the minimal implementation, run it and see it pass, then commit locally.
- Free sources only, verbatim: Pixabay, Pexels, Unsplash, Wikimedia Commons CC0 / public domain / CC BY, NASA, Smithsonian Open Access (CC0-marked items only). No purchases. No Adobe Stock, Shutterstock, Getty, or iStock.
- CC BY-SA is allowed only when attribution is complete and share-alike is recorded on the source block. Prefer CC0, public domain, CC BY, Unsplash, Pexels, Pixabay, or NASA when a substitute exists.
- Skip living-celebrity photos. Do not ship Editorial Use Only images. Block estate-controlled likenesses, including Albert Einstein. Do not use night-time Eiffel Tower lighting, the Atomium, or the Hollywood Sign.
- Do not delete existing work from git history. Quarantine unlicensed packs by moving them out of `public/assets/graphic-packs/picture/` into `docs/picture-rights/quarantine/`, and keep an audit note. Jubba confirmed the audit/fix; still keep a quarantine copy in the repo.
- Do not commit API keys, tokens, or `.local.json` key files. The importer already supports `PEXELS_API_KEY`, `PIXABAY_API_KEY`, and `scripts/royaltyFreeApiKeys.local.json` (gitignored).
- Do not call the Unsplash API to fetch images for bundling (its API requires hotlinking). Unsplash images may be bundled under the Unsplash License only when a person has verified the source page and the importer downloads from a recorded file URL.
- `npm test` and `npm run dlc:lint-picture-manifests` must stay green at the end of every task that wires lint or adds a shipped pack.
- Do not invent new category names. Use the 50 exact Hot Seat names and ids listed in the wave registry.
- This is a commercial mobile/web party game with IAP and DLC. A photographer's license does not clear publicity, trademarks, or estate rights. The validator flags those cases; it is not a substitute for legal advice.

## Confirmed scope (Jubba, 29 Nov 2026, Europe/London)

- Free sources only (the list above). No purchases.
- Skip living-celebrity photos and replace the existing risky shots: Rihanna waxwork (`celebrities-05-main.jpg`), Cristiano Ronaldo statue (`celebrities-03-imposter.jpg`), Einstein bust (`celebrities-10-main.jpg`). Audit and fix the 17-image `music-albums-complete-v1` pack, which currently has no license metadata.
- Plan picture clues for all 50 Hot Seat categories, phased in reviewable batches rather than one giant PR.

Sourcing research and sample URLs live in `/workspace/pof-specs/2026-11-29-picture-clues-sourcing-plan.md`. The repo already has Flash Frame (`src/data/roundTypes.js`, id `picture`), a Pexels/Pixabay importer (`scripts/importPicturePackFromRoyaltyFree.cjs`), lint (`scripts/lintPictureDlcManifests.cjs`), and sync (`scripts/syncPictureDlcManifests.cjs`). `core-v1` already ships 60 Pixabay pairs. The gap is schema strictness, credits, hygiene, and coverage.

## File structure

**Create:**

- `scripts/lib/pictureManifestLicense.cjs` — allowed license types, denylist, source/entry/manifest lint, file size and format checks, credit builder. CommonJS so the existing lint CLI can `require` it. Tests load it with `createRequire`.
- `src/data/pictureLicenseCredits.js` — ESM wrapper that exports `buildRequiredPictureCredits` and `buildSettingsCreditItems` for the React app.
- `src/data/pictureWaveRegistry.js` — the 12 content waves and all 50 category ids, pair targets, and clue types.
- `tests/picture/pictureManifestLicense.test.mjs`
- `tests/picture/pictureLicenseCredits.test.mjs`
- `tests/picture/pictureWaveRegistry.test.mjs`
- `tests/picture/importPicturePackLicense.test.mjs`
- `docs/picture-rights/quarantine/README.md` — created when Task 5 runs
- Wave pack directories under `public/assets/graphic-packs/picture/wave-NN-...-v1/` as each wave ships, plus a matching spec under `tools/royalty-free-import-template/wave-NN.spec.json`

**Modify:**

- `scripts/lintPictureDlcManifests.cjs` — require the shared module; only run `main()` when `require.main === module`; apply the new license and file checks.
- `scripts/syncPictureDlcManifests.cjs` — call the same `lintManifest` so a sync cannot publish an invalid pack.
- `scripts/importPicturePackFromRoyaltyFree.cjs` — write `licenseType`, `attributionRequired`, `attributionText`, and `subjectRights` on every source block; add Wikimedia and NASA search helpers; add spec `mainSource` / `imposterSource` for Unsplash and Smithsonian; stop adding celebrity-style query expansions.
- `tools/royalty-free-import-template/picture-import.spec.example.json` and `tools/dlc-import-template/docs/picture-manifest.schema.example.json` — document the new fields and allow `.jpg` / `.jpeg` / `.webp` as well as `.png`.
- `src/App.jsx` — Settings credits list is built from manifests plus the existing OpenAI and Anthropic thank-yous.
- `src/data/README.md` and `README.md` — document license fields and the importer rules.
- `public/assets/graphic-packs/picture/core-v1/manifest.json` and the three replaced image files in `core-v1/images/`.
- `public/assets/graphic-packs/picture/music-albums-complete-v1/` — move to quarantine after the audit, then regenerate `src/data/generatedPictureDlcManifests.js`.

**Do not modify:** lobby prompt picking, billing, Firebase, store workflows, or theme DLC host art, except where Settings credits are rendered in `src/App.jsx`.

## Pull request slicing

Each PR must be reviewable on its own and leave `npm test` plus picture lint green.

1. Foundation (Tasks 1-3): license module, tests, credits UI. Lint CLI is not yet strict against the live music-albums pack.
2. Hygiene (Tasks 4-5): replace the three risky `core-v1` shots; audit and quarantine `music-albums-complete-v1`; then turn on strict lint for every pack still under `public/assets/graphic-packs/picture/`.
3. Importer (Task 6): Wikimedia / NASA / manual URL support and automatic license fields.
4. Wave registry and playbook (Tasks 7-8): all 50 categories registered, no content packs shipped yet.
5. Content waves 1-12 (Tasks 9-20): one PR per wave.

Do not combine a content wave with foundation work.

## License field contract

Every `sourceMain` and `sourceImposter` object on a shipped entry must contain:

```js
{
  provider: 'pixabay' | 'pexels' | 'unsplash' | 'wikimedia' | 'nasa' | 'smithsonian' | 'nps' | 'loc',
  providerId: String,
  contributor: String,
  contributorProfile: String, // may be empty when the source has no profile URL
  sourcePageUrl: String,      // required, absolute http(s) URL
  license: String,            // human label, e.g. 'CC BY 4.0' or 'Pexels License'
  licenseUrl: String,         // required, absolute http(s) URL
  licenseType: 'cc0' | 'public-domain' | 'cc-by' | 'cc-by-sa' | 'unsplash' | 'pexels' | 'pixabay' | 'nasa' | 'smithsonian-cc0',
  attributionRequired: Boolean,
  attributionText: String,    // already formatted for the credits screen
  subjectRights: 'none' | 'public-domain-person' | 'architecture-public',
  rightsNotes: String         // may be empty
}
```

`attributionRequired` must be `true` when `licenseType` is `cc-by`, `cc-by-sa`, or `nasa`, and the `attributionText` must then be a non-empty string. For `smithsonian-cc0`, `public-domain`, `cc0`, `unsplash`, `pexels`, and `pixabay`, attribution is optional but the contributor and URLs must still be recorded when known.

`subjectRights` values `living-person`, `estate-controlled`, and `editorial` are always lint errors, even if the photographer's license is CC0.

File rules for referenced media: extension `.jpg`, `.jpeg`, `.png`, or `.webp`; size at least 8 KB and at most 800 KB; JPEG/PNG width at least 800 pixels when the header can be read. GIF is rejected.

---

### Task 1: License module and failing tests for source metadata

**Files:**
- Create: `scripts/lib/pictureManifestLicense.cjs`
- Test: `tests/picture/pictureManifestLicense.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces: `ALLOWED_LICENSE_TYPES`, `ATTRIBUTION_REQUIRED_TYPES`, `BLOCKED_SUBJECT_RIGHTS`, `MAX_IMAGE_BYTES`, `MIN_IMAGE_BYTES`, `ALLOWED_IMAGE_EXTENSIONS`, `collectSourceProblems(source, label)`, `collectEntryProblems(entry, index, options)`, `lintManifest(manifest, options)`, `buildRequiredPictureCredits(manifests)`

- [ ] **Step 1: Write the failing tests**

Create `tests/picture/pictureManifestLicense.test.mjs` with `node:test` / `node:assert/strict`, and load the module via `createRequire(import.meta.url)` as `../../scripts/lib/pictureManifestLicense.cjs`.

Include a `validSource(overrides)` helper that returns a complete CC BY Wikimedia source block (provider, providerId, contributor, contributorProfile, sourcePageUrl, license, licenseUrl, licenseType `cc-by`, attributionRequired `true`, attributionText, subjectRights `none`, rightsNotes `''`). Include a `validEntry(overrides)` helper that returns a complete entry with `sourceMain` (NASA) and `sourceImposter` (Pexels).

Tests that must exist:

1. `collectSourceProblems` returns `[]` for a complete CC BY source.
2. `collectSourceProblems` rejects a missing `licenseType`.
3. `collectSourceProblems` rejects `editorial`, `paid-standard`, `paid-extended`, and `unknown` license types.
4. `collectSourceProblems` rejects `living-person`, `estate-controlled`, and `editorial` `subjectRights` (iterate `BLOCKED_SUBJECT_RIGHTS`).
5. `collectSourceProblems` requires non-empty `attributionText` when `licenseType` is in `ATTRIBUTION_REQUIRED_TYPES` (`cc-by`, `cc-by-sa`, `nasa`).
6. `collectSourceProblems` / `collectEntryProblems` flag denylisted terms: attribution text containing `Rihanna`; entry main `Albert Einstein Forest Artwork`; entry main `Eiffel Tower at night illumination`.
7. `collectEntryProblems` does **not** flag `Gordon Setter Dog Portrait` as Gordon Ramsay (do not use a bare `gordon` denylist token).
8. `lintManifest` reports missing `sourceMain` when `checkFiles` is false.
9. `lintManifest` with `checkFiles: true` against a temp dir flags a tiny fake `science-01-main.jpg` and a `.gif` imposter file.

Use `mkdtempSync` / `writeFileSync` / `mkdirSync` from `node:fs` for the file-size test. Assert `result.ok === false` and that `result.problems` is an array of strings.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/picture/pictureManifestLicense.test.mjs`

Expected: FAIL because `scripts/lib/pictureManifestLicense.cjs` does not exist (`Cannot find module`).

- [ ] **Step 3: Write the minimal license module**

Create `scripts/lib/pictureManifestLicense.cjs` (CommonJS, `module.exports`) with these frozen constants and functions.

Constants:

```js
const ALLOWED_LICENSE_TYPES = Object.freeze([
  'cc0', 'public-domain', 'cc-by', 'cc-by-sa', 'unsplash', 'pexels', 'pixabay', 'nasa', 'smithsonian-cc0',
]);
const ATTRIBUTION_REQUIRED_TYPES = Object.freeze(['cc-by', 'cc-by-sa', 'nasa']);
const BLOCKED_SUBJECT_RIGHTS = Object.freeze(['living-person', 'estate-controlled', 'editorial']);
const ALLOWED_SUBJECT_RIGHTS = Object.freeze(['none', 'public-domain-person', 'architecture-public']);
const ALLOWED_PROVIDERS = Object.freeze(['pixabay', 'pexels', 'unsplash', 'wikimedia', 'nasa', 'smithsonian', 'nps', 'loc']);
const ALLOWED_IMAGE_EXTENSIONS = Object.freeze(['.jpg', '.jpeg', '.png', '.webp']);
const MIN_IMAGE_BYTES = 8 * 1024;
const MAX_IMAGE_BYTES = 800 * 1024;
```

Denylist (whole-word / phrase only; do not add bare `gordon`):

```js
const RIGHTS_DENYLIST = Object.freeze([
  { id: 'rihanna', pattern: /\brihanna\b/i, reason: 'living-celebrity' },
  { id: 'cristiano-ronaldo', pattern: /\bcristiano\s+ronaldo\b|\bronaldo bronze\b|\bronaldo statue\b/i, reason: 'living-celebrity' },
  { id: 'einstein', pattern: /\balbert einstein\b|\beinstein\b/i, reason: 'estate-controlled' },
  { id: 'taylor-swift', pattern: /\btaylor swift\b/i, reason: 'living-celebrity' },
  { id: 'editorial', pattern: /\beditorial use only\b|\beditorial-only\b/i, reason: 'editorial' },
  { id: 'hollywood-sign', pattern: /\bhollywood sign\b/i, reason: 'trademark' },
  { id: 'atomium', pattern: /\batomium\b/i, reason: 'landmark-permission' },
  { id: 'eiffel-night', pattern: /\beiffel tower\b.*\b(night|illuminat|twinkling lights)\b|\b(night|illuminat).*\beiffel tower\b/i, reason: 'landmark-permission' },
]);
```

`collectSourceProblems(source, label, extra = {})` must: reject a missing source object; require an allowed provider, non-empty `providerId` and `contributor`, http(s) `sourcePageUrl` and `licenseUrl`, non-empty `license`, allowed `licenseType` and `subjectRights`; force `attributionRequired === true` and non-empty `attributionText` for attribution-required types; run the denylist on contributor, attribution text, rights notes, license, source URL, and `extra` fields (`main`, `imposter`, `hint`, file names).

`collectEntryProblems(entry, index, options)` must check `entryId`, `main`, `imposter`, media file names, both source blocks, denylist on titles, and when `options.checkFiles` and `options.repoRoot` are set, check extension, existence, and byte size under `options.basePath` or `manifest.basePath`.

`lintManifest(manifest, options)` returns `{ ok, problems }`. It keeps the existing structural checks (id, label, category `picture`, basePath, non-empty entries, unique entryIds) and appends `collectEntryProblems` for each entry.

`buildRequiredPictureCredits(manifests)` walks enabled manifests only (`enabled !== false`), emits `{ name, blurb, url }` for sources with `attributionRequired === true` and non-empty `attributionText`, and de-duplicates on `name|url`. `blurb` is `` `${manifest.label} • ${source.license}` ``. `url` is `sourcePageUrl` or `licenseUrl`.

Export all constants and functions listed in Interfaces via `module.exports`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `node --test tests/picture/pictureManifestLicense.test.mjs`

Expected: PASS (all tests in that file).

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/pictureManifestLicense.cjs tests/picture/pictureManifestLicense.test.mjs
git commit -m "test: add Flash Frame license lint module"
```

Commit only on the feature branch. Do not push.

---

### Task 2: Credits builder tests and ESM wrapper

**Files:**
- Create: `src/data/pictureLicenseCredits.js`
- Test: `tests/picture/pictureLicenseCredits.test.mjs`

**Interfaces:**
- Consumes: `buildRequiredPictureCredits(manifests)` from Task 1
- Produces: `buildRequiredPictureCredits` and `buildSettingsCreditItems(manifests, extraItems)` from `src/data/pictureLicenseCredits.js`

- [ ] **Step 1: Write the failing tests**

Create `tests/picture/pictureLicenseCredits.test.mjs` importing both functions from `../../src/data/pictureLicenseCredits.js`.

Use a NASA source with `attributionRequired: true` and a Pexels source with `attributionRequired: false`. Tests:

1. `buildRequiredPictureCredits` returns one unique NASA credit from an enabled pack and ignores a disabled pack that would otherwise add `"Should not appear"`.
2. `buildSettingsCreditItems` returns required credits first, then extra thank-yous such as Pexels and OpenAI, without duplicating keys.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/picture/pictureLicenseCredits.test.mjs`

Expected: FAIL because `src/data/pictureLicenseCredits.js` does not exist.

- [ ] **Step 3: Write the ESM wrapper**

Create `src/data/pictureLicenseCredits.js`. Preferred implementation: `createRequire(import.meta.url)` to load `../../scripts/lib/pictureManifestLicense.cjs`, re-export `buildRequiredPictureCredits`, and add:

```js
export function buildSettingsCreditItems(manifests, extraItems = []) {
  const required = buildRequiredPictureCredits(manifests);
  const seen = new Set(required.map((item) => `${item.name}|${item.url}`));
  const extras = [];
  for (const item of extraItems) {
    const key = `${item.name}|${item.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    extras.push(item);
  }
  return [...required, ...extras];
}
```

If `npx vite build` fails on `createRequire`, move the pure credit functions into this ESM file (they do not use `fs`) and keep validation in the `.cjs` file. If you duplicate the credit builder, add a test that both paths agree on the same fixture.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `node --test tests/picture/pictureLicenseCredits.test.mjs`

Expected: PASS.

Also run: `npx vite build`

Expected: build succeeds. If it fails on `createRequire`, apply the fallback and re-run tests and the build.

- [ ] **Step 5: Commit**

```bash
git add src/data/pictureLicenseCredits.js tests/picture/pictureLicenseCredits.test.mjs
git commit -m "feat: build Flash Frame credits from manifest licenses"
```

---

### Task 3: Wire the Settings credits screen

**Files:**
- Modify: `src/App.jsx` (`SettingsScreen`, current hardcoded `creditItems` at about line 7168, list under "Credits & Acknowledgements" at about line 7431)
- Test: `tests/picture/pictureLicenseCredits.test.mjs`

**Interfaces:**
- Consumes: `buildSettingsCreditItems(manifests, extraItems)` and `PICTURE_DLC_MANIFESTS`
- Produces: Settings credits list that starts with required per-image attributions

- [ ] **Step 1: Lock the thank-you order with a test**

Add a test in `tests/picture/pictureLicenseCredits.test.mjs` that a required CC BY Taj Mahal credit comes first, followed by Pexels, Pixabay, OpenAI, and Anthropic, using the exact blurb strings already in `src/App.jsx`.

- [ ] **Step 2: Run the test**

Run: `node --test tests/picture/pictureLicenseCredits.test.mjs`

Expected: PASS once Task 2 has exported `buildSettingsCreditItems`.

- [ ] **Step 3: Replace the hardcoded Settings list**

In `src/App.jsx`, import:

```js
import { PICTURE_DLC_MANIFESTS } from './data/pictureDlcManifests';
import { buildSettingsCreditItems } from './data/pictureLicenseCredits.js';
```

(If `PICTURE_DLC_MANIFESTS` is already imported, do not duplicate it.)

Replace the hardcoded `const creditItems = [ ... ]` block inside `SettingsScreen` with a call to `buildSettingsCreditItems(PICTURE_DLC_MANIFESTS, [Pexels, Pixabay, OpenAI, Anthropic])`, keeping the four existing thank-you objects verbatim. Leave the existing credits markup unchanged; it already renders `item.name`, `item.blurb`, and `item.url`.

- [ ] **Step 4: Verify tests and the production build**

```bash
node --test tests/picture/pictureLicenseCredits.test.mjs
npx vite build
```

Expected: tests PASS; Vite build succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/App.jsx tests/picture/pictureLicenseCredits.test.mjs
git commit -m "feat: show required Flash Frame attributions in Settings"
```

---

### Task 4: Replace the three risky core-v1 shots

**Files:**
- Modify: `public/assets/graphic-packs/picture/core-v1/images/celebrities-05-main.jpg`
- Modify: `public/assets/graphic-packs/picture/core-v1/images/celebrities-03-imposter.jpg`
- Modify: `public/assets/graphic-packs/picture/core-v1/images/celebrities-10-main.jpg`
- Modify: `public/assets/graphic-packs/picture/core-v1/manifest.json` (entries `celebrities-05`, `celebrities-03`, `celebrities-10`)
- Modify: `public/assets/graphic-packs/picture/core-v1/import-attribution.json` to match
- Test: `tests/picture/pictureManifestLicense.test.mjs`

**Interfaces:**
- Consumes: `collectEntryProblems`, `lintManifest`, `RIGHTS_DENYLIST`
- Produces: three safe Pic & Mix pairs whose source blocks will pass Task 5's strict lint

Replacement brief (use these or equally safe free-source substitutes; do not keep a recognizable living likeness, waxwork, or Einstein bust):

| Entry | Old problem | New titles | Suggested sources |
| --- | --- | --- | --- |
| `celebrities-05` | `celebrities-05-main.jpg` is a Rihanna waxwork labelled "Pop Star Portrait" | main: "Empty Concert Stage"; replace "Celebrity Chef in Kitchen" with "Home Kitchen Counter" if the current chef photo is a recognizable person | Pexels, Pixabay, or Unsplash venue or kitchen. Prefer no recognizable face. |
| `celebrities-03` | Imposter is the Madeira Cristiano Ronaldo statue | keep "Laptop Workspace with Coffee" if it has no logos; imposter: "Harbor Marina Boats" | Wikimedia, Pexels, or Pixabay harbor photo, `subjectRights: "none"` |
| `celebrities-10` | Main is a bust row including Einstein | main: "Charles Darwin, 1868"; keep the existing object photo only if it is not a living likeness | Darwin: https://commons.wikimedia.org/wiki/File:Charles_Darwin_photograph_by_Julia_Margaret_Cameron,_1868.jpg (`licenseType: "public-domain"`, `subjectRights: "public-domain-person"`) |

- [ ] **Step 1: Write a regression test for the old titles**

Add a test that these retired titles are flagged: "Pop Star Portrait" (denylist may not catch this title alone — also test attribution text "Wax figure of Rihanna"), "Cristiano Ronaldo Bronze Statue", and "Albert Einstein Forest Artwork". Then add a live-manifest test (after Step 3) that entries `celebrities-05`, `celebrities-03`, and `celebrities-10` in `public/assets/graphic-packs/picture/core-v1/manifest.json` pass `collectEntryProblems(..., { repoRoot, checkFiles: true })`.

- [ ] **Step 2: Run the tests**

Run: `node --test tests/picture/pictureManifestLicense.test.mjs`

Expected: the denylist regression PASS. The live entry test FAIL until the files and titles are updated.

- [ ] **Step 3: Replace the three images and update the manifest**

Download chosen free-source files (do not commit API keys). Resize to about 1280px on the long edge, JPEG, under 800 KB. Overwrite the three filenames so existing `mainMediaFile` / `imposterMediaFile` values can stay the same. Update titles and write complete `sourceMain` / `sourceImposter` blocks. Update `import-attribution.json`. Do not use night-time Eiffel lighting, living faces, or Einstein imagery as the replacement.

- [ ] **Step 4: Re-run the tests**

Run: `node --test tests/picture/pictureManifestLicense.test.mjs`

Expected: PASS, including the live `core-v1` entry test.

- [ ] **Step 5: Commit**

```bash
git add public/assets/graphic-packs/picture/core-v1 tests/picture/pictureManifestLicense.test.mjs
git commit -m "fix: replace risky Flash Frame likenesses in core-v1"
```

---

### Task 5: Audit and quarantine music-albums-complete-v1, then turn on strict lint

**Files:**
- Create: `docs/picture-rights/quarantine/README.md`
- Create: `docs/picture-rights/quarantine/music-albums-complete-v1-audit.md`
- Modify (move, do not delete): `public/assets/graphic-packs/picture/music-albums-complete-v1/` to `docs/picture-rights/quarantine/music-albums-complete-v1/`
- Modify: `scripts/lintPictureDlcManifests.cjs`, `scripts/syncPictureDlcManifests.cjs`, `src/data/generatedPictureDlcManifests.js` (via sync)

**Interfaces:**
- Consumes: `lintManifest(manifest, { repoRoot, checkFiles })`
- Produces: lint CLI that fails a shipped pack with missing licenses; music-albums no longer shipped

Audit rule, applied in this order:

1. Open every file in `music-albums-complete-v1/images/` and all 17 manifest entries (Beatles, Beach Boys, Blur, Oasis, Radiohead, Nirvana, Clash, Rolling Stones, Metallica, Slipknot, No Doubt, Blondie, Aqua, Smashing Pumpkins, 2Pac, Robbie Williams, Limp Bizkit).
2. If an image is, or is substantially, a real album cover, or no free-source license can be truthfully recorded, it cannot stay in `public/assets/graphic-packs/picture/`.
3. If — and only if — an image is original POF-owned parody art with no unlicensed third-party artwork or likeness, record that in the audit and still move the pack out of the shipping folder until the Music wave can rebuild it with complete metadata. Do not invent a Pixabay or CC license for album artwork.

- [ ] **Step 1: Write a fixture test**

Add a test that an `albums-complete-01` entry with Beatles / Pet Sounds titles and `.png` filenames but no source blocks fails `collectEntryProblems` because `sourceMain` is missing.

- [ ] **Step 2: Run the test**

Run: `node --test tests/picture/pictureManifestLicense.test.mjs`

Expected: PASS.

- [ ] **Step 3: Write the audit, move the pack, and hook strict lint**

Write `docs/picture-rights/quarantine/README.md` (this folder holds unshipped audit copies) and `docs/picture-rights/quarantine/music-albums-complete-v1-audit.md` listing all 17 entries and the audit outcome.

```bash
mkdir -p docs/picture-rights/quarantine
git mv public/assets/graphic-packs/picture/music-albums-complete-v1 docs/picture-rights/quarantine/music-albums-complete-v1
```

Update `scripts/lintPictureDlcManifests.cjs` to `require('./lib/pictureManifestLicense.cjs')`, call `lintManifest(..., { repoRoot, checkFiles: true })`, export `{ lintFile, main }`, and run `main()` only when `require.main === module`. In `scripts/syncPictureDlcManifests.cjs`, replace the local `validateManifest` body with the same `lintManifest` call.

Then run: `npm run dlc:sync-picture-manifests`

Expected: `src/data/generatedPictureDlcManifests.js` no longer includes `music-albums-complete-v1`.

If `core-v1`, `city-scenes-v1`, or `coastal-v1` fail the new fields, add `licenseType: "pixabay"`, `attributionRequired: false`, `subjectRights: "none"`, and `attributionText` from the existing Pixabay contributor data in the same commit. Review `places-02` (Times Square / Shibuya). If advertising dominates the frame, replace it; if it is an acceptable architectural view, add a `rightsNotes` mention of visible signage. A denylist hit must be replaced.

- [ ] **Step 4: Verify lint and tests**

```bash
npm test
npm run dlc:lint-picture-manifests
```

Expected: `npm test` PASS. Lint prints `OK` for the remaining packs under `public/assets/graphic-packs/picture/`.

- [ ] **Step 5: Commit**

```bash
git add scripts/lintPictureDlcManifests.cjs scripts/syncPictureDlcManifests.cjs \
  src/data/generatedPictureDlcManifests.js \
  docs/picture-rights public/assets/graphic-packs/picture \
  tests/picture/pictureManifestLicense.test.mjs
git commit -m "fix: quarantine unlicensed album-cover pack and enforce picture license lint"
```

---

### Task 6: Extending the importer to record licenses and support Wikimedia, NASA, and manual URLs

**Files:**
- Create: `scripts/lib/pictureImporterAttribution.cjs`
- Modify: `scripts/importPicturePackFromRoyaltyFree.cjs`
- Modify: `tools/royalty-free-import-template/picture-import.spec.example.json`
- Test: `tests/picture/importPicturePackLicense.test.mjs`

**Interfaces:**
- Consumes: `ALLOWED_LICENSE_TYPES`, `collectSourceProblems`
- Produces: `buildAttributionFromProvider(provider, raw)`, `buildQueryCandidates(primaryQuery, options)`, and importer writes of complete source blocks

- [ ] **Step 1: Write failing tests**

Create `tests/picture/importPicturePackLicense.test.mjs` that `createRequire`s `../../scripts/lib/pictureImporterAttribution.cjs`.

Tests:

1. `buildAttributionFromProvider('pexels', { id, photographer, photographer_url, url })` returns `provider: 'pexels'`, `licenseType: 'pexels'`, `attributionRequired: false`, `subjectRights: 'none'`, the photographer as `contributor`, and a `licenseUrl` matching `/pexels\.com\/license/`.
2. `buildAttributionFromProvider('wikimedia', { title: 'File:Lion_waiting_in_Namibia.jpg', artist: 'Kevin Pluck', descriptionUrl, licenseShortName: 'CC BY 2.0', licenseUrl })` returns `licenseType: 'cc-by'`, `attributionRequired: true`, and attribution text containing `Kevin Pluck`.
3. Wikimedia input with `licenseShortName: 'CC BY-NC 4.0'` throws `/license/i`.
4. `buildQueryCandidates('red microphone', { groupId: 'celebrities', fallbackValue: 'Pop Icon' })` does not include queries matching `/red carpet|celebrity portrait|celebrity$/i`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/picture/importPicturePackLicense.test.mjs`

Expected: FAIL because `scripts/lib/pictureImporterAttribution.cjs` does not exist.

- [ ] **Step 3: Implement helpers and wire the importer**

Create `scripts/lib/pictureImporterAttribution.cjs`:

- `licenseTypeFromWikimedia(licenseShortName)` maps CC0, Public domain, CC BY 2.0 / 4.0, and CC BY-SA variants to the allowed enum, and throws for NC, All rights reserved, or missing licenses.
- `buildAttributionFromProvider(provider, raw)` returns a complete source block for `pexels`, `pixabay`, `wikimedia`, `nasa`, `unsplash`, and `smithsonian`.
- Move `buildQueryCandidates` here and delete the `groupId === 'celebrities'` branch that pushes `celebrity`, `red carpet`, and `celebrity portrait`.

In `scripts/importPicturePackFromRoyaltyFree.cjs`:

- `--provider` accepts `pexels`, `pixabay`, `wikimedia`, and `nasa`.
- If an entry has `mainSource` / `imposterSource` (page URL, file URL, licenseType, contributor), download that file and validate the metadata with `collectSourceProblems` before writing.
- Wikimedia search uses `https://commons.wikimedia.org/w/api.php` with `extmetadata` and skips hits whose license cannot be mapped.
- NASA search uses `https://images-api.nasa.gov/search` and records `licenseType: 'nasa'`, `attributionRequired: true`, and the item credit line. Do not use NASA logos as the clue.
- After writing `manifest.json`, run `lintManifest(..., { repoRoot, checkFiles: true })` and fail the import if lint fails.

Update the example spec with a `mainSource` object.

- [ ] **Step 4: Re-run the tests**

```bash
node --test tests/picture/importPicturePackLicense.test.mjs
npm test
```

Expected: PASS. Do not run a live import in tests. Do not commit API keys.

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/pictureImporterAttribution.cjs scripts/importPicturePackFromRoyaltyFree.cjs \
  tools/royalty-free-import-template/picture-import.spec.example.json \
  tests/picture/importPicturePackLicense.test.mjs
git commit -m "feat: record free-source licenses in the picture importer"
```

Do not start wave content until Tasks 1-6 are on a reviewable foundation branch. Push only after Jubba approves.

---

### Task 7: Wave registry covering all 50 Hot Seat categories

**Files:**
- Create: `src/data/pictureWaveRegistry.js`
- Test: `tests/picture/pictureWaveRegistry.test.mjs`

**Interfaces:**
- Consumes: `CATEGORY_PROMPT_PACKS` from `src/data/packs/categoryPromptPacks.js` and `DEFAULT_CATEGORIES` from `src/data/categories.js` (there is no `CATEGORY_META` or `DEFAULT_HOT_SEAT_CATEGORY_IDS` export; use these existing lists)
- Produces: `PICTURE_CONTENT_WAVES` and `ALL_WAVE_CATEGORY_IDS`

Write the registry exactly as follows (50 unique ids, no invented names). `shipped` stays `false` until that wave's content PR lands.

```js
export const PICTURE_CONTENT_WAVES = Object.freeze([
  {
    id: 'wave-01',
    packId: 'wave-01-science-history-v1',
    label: 'Science and Historical Figures',
    minPairs: 20,
    shipped: false,
    categories: [
      { id: 'science', minPairs: 10, clueTypes: 'lab glassware, telescopes, Hubble / NASA scenes, periodic-table typography, fossils, weather instruments — no living scientists' },
      { id: 'historical-figures', minPairs: 10, clueTypes: 'public-domain portraits of deceased historical figures (Darwin, Lincoln, Curie) — no living people, no Einstein' },
    ],
  },
  {
    id: 'wave-02',
    packId: 'wave-02-places-animals-v1',
    label: 'Places and Animals expansion',
    minPairs: 20,
    shipped: false,
    categories: [
      { id: 'places', minPairs: 10, clueTypes: 'daytime public-domain or CC landmarks (Colosseum, Statue of Liberty, Taj Mahal); no night Eiffel lighting, no Atomium, no Hollywood Sign' },
      { id: 'animals', minPairs: 10, clueTypes: 'wildlife and pets; no staged celebrity-with-animal photos' },
    ],
  },
  {
    id: 'wave-03',
    packId: 'wave-03-food-jobs-hobbies-fashion-v1',
    label: 'Food, Jobs, Hobbies, Fashion Fails',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'food', minPairs: 10, clueTypes: 'dishes and ingredients; avoid trademarked restaurant interiors' },
      { id: 'jobs', minPairs: 10, clueTypes: 'tools and workplaces with unrecognizable or no faces' },
      { id: 'hobbies', minPairs: 10, clueTypes: 'craft, gardening, instruments, cameras — objects, not influencers' },
      { id: 'fashion-fails', minPairs: 10, clueTypes: 'generic outfits, shoes, laundry, empty runways — no living models or brand logos' },
    ],
  },
  {
    id: 'wave-04',
    packId: 'wave-04-cars-travel-party-festivals-v1',
    label: 'Cars, Travel Disasters, Party, Festivals',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'cars-motors', minPairs: 10, clueTypes: 'generic vehicles and roads; no manufacturer logo close-ups as the clue' },
      { id: 'travel-disasters', minPairs: 10, clueTypes: 'delayed boards typography, weather, luggage, delayed trains — no airline trademarks as the subject' },
      { id: 'party', minPairs: 10, clueTypes: 'balloons, tables, cake, empty venues' },
      { id: 'festivals-holidays', minPairs: 10, clueTypes: 'seasonal decorations and public parades without recognizable living celebrities' },
    ],
  },
  {
    id: 'wave-05',
    packId: 'wave-05-superstitions-school-roommate-weird-v1',
    label: 'Superstitions, School, Roommate Chaos, Weird',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'superstitions', minPairs: 10, clueTypes: 'ladders, black cats, broken mirrors, lucky charms as objects' },
      { id: 'school-uni', minPairs: 10, clueTypes: 'classrooms, lockers, graduation caps, libraries — no school-brand marks' },
      { id: 'roommate-chaos', minPairs: 10, clueTypes: 'messy rooms, dishes, laundry, lost keys' },
      { id: 'weird', minPairs: 10, clueTypes: 'odd objects and optical curiosities — no medical gore, no living oddity celebrities' },
    ],
  },
  {
    id: 'wave-06',
    packId: 'wave-06-art-books-picmix-history-v1',
    label: 'Art, Books, Pic & Mix, History props',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'art', minPairs: 10, clueTypes: 'public-domain paintings, palettes, galleries, empty frames — no living-artist portraits' },
      { id: 'books', minPairs: 10, clueTypes: 'generic books, libraries, typography of public-domain titles — no current cover art' },
      { id: 'pic-mix', minPairs: 10, clueTypes: 'object puns and mixed still lifes; no living-celebrity portraits' },
      { id: 'celebrities', minPairs: 10, clueTypes: 'historical public-domain portraits or generic props (empty red carpet, vacant stage) — never a living celebrity photo' },
    ],
  },
  {
    id: 'wave-07',
    packId: 'wave-07-sports-music-tech-theatre-v1',
    label: 'Sports, Music, Tech, Theatre',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'sports', minPairs: 10, clueTypes: 'venues, balls, empty pitches, generic kit — no living player likeness, no league logos as the subject' },
      { id: 'music', minPairs: 10, clueTypes: 'instruments, empty venues, vinyl typography you created — no real album covers, no living performers' },
      { id: 'tech', minPairs: 10, clueTypes: 'generic keyboards, cables, labs — no Apple, Google, or similar logos as the subject' },
      { id: 'theatre', minPairs: 10, clueTypes: 'empty stages, masks, playbills you typeset from public-domain play titles' },
    ],
  },
  {
    id: 'wave-08',
    packId: 'wave-08-movies-tv-games-toys-v1',
    label: 'Movies, TV, Games, Toys',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'movies', minPairs: 10, clueTypes: 'empty cinemas, popcorn, clapperboards, cameras — no poster art, no living actor stills' },
      { id: 'tv', minPairs: 10, clueTypes: 'generic living rooms and CRT or modern TVs off or showing abstract colour — no show stills' },
      { id: 'games', minPairs: 10, clueTypes: 'controllers and generic consoles without logo close-ups — no box art' },
      { id: 'toys', minPairs: 10, clueTypes: 'generic wooden or unbranded toys — no LEGO, Barbie, or other brand marks' },
    ],
  },
  {
    id: 'wave-09',
    packId: 'wave-09-combat-comedy-gameshows-horror-v1',
    label: 'Wrestling, UFC, Motorsport, Comedy, Game Shows, Horror',
    minPairs: 60,
    shipped: false,
    categories: [
      { id: 'wrestling', minPairs: 10, clueTypes: 'empty rings, ropes, boots — no WWE marks, no wrestler likeness' },
      { id: 'ufc', minPairs: 10, clueTypes: 'empty cages, gloves, gyms — no UFC marks, no fighter likeness' },
      { id: 'motorsport', minPairs: 10, clueTypes: 'track tarmac, helmets, pit-lane objects — no team liveries or driver likeness' },
      { id: 'comedy', minPairs: 10, clueTypes: 'open-mic rooms, microphones, whoopee cushions — no living comedian photos' },
      { id: 'game-shows', minPairs: 10, clueTypes: 'podiums, buzzers, score typography you created — no ITV or network marks' },
      { id: 'horror', minPairs: 10, clueTypes: 'foggy houses, pumpkins, generic masks — no film stills or branded slashers' },
    ],
  },
  {
    id: 'wave-10',
    packId: 'wave-10-musicals-eurovision-bands-nerd-v1',
    label: 'Musicals, Eurovision, Bands, Nerd Culture',
    minPairs: 40,
    shipped: false,
    categories: [
      { id: 'musicals', minPairs: 10, clueTypes: 'theatre interiors and typography of public-domain show titles — no West End stills' },
      { id: 'eurovision', minPairs: 10, clueTypes: 'flags, sparkle, empty arenas — no performer photos, no official Eurovision logo' },
      { id: 'girl-bands-vs-boy-bands', minPairs: 10, clueTypes: 'microphones, sequins, empty stages — no living band members' },
      { id: 'nerd-culture', minPairs: 10, clueTypes: 'dice, books, generic consoles, telescopes — no franchise marks' },
    ],
  },
  {
    id: 'wave-11',
    packId: 'wave-11-anime-cartoons-comics-nostalgia-boardgames-v1',
    label: 'Anime, Cartoons, Comics, Nostalgia, Board Games',
    minPairs: 50,
    shipped: false,
    categories: [
      { id: 'anime', minPairs: 10, clueTypes: 'sakura, ramen, trains, city crossings — no copyrighted character art' },
      { id: 'cartoons', minPairs: 10, clueTypes: 'animation desks, paint, generic cels you create — no studio characters' },
      { id: 'comic-books-manga', minPairs: 10, clueTypes: 'blank word balloons, ink, newsprint — no Marvel, DC, or manga pages' },
      { id: 'childhood-nostalgia', minPairs: 10, clueTypes: 'playgrounds, generic sweets shapes, retro radios — no brand packaging' },
      { id: 'board-game-lore', minPairs: 10, clueTypes: 'dice, pawns, blank boards — no Catan, Monopoly, or other published art' },
    ],
  },
  {
    id: 'wave-12',
    packId: 'wave-12-myths-conspiracy-dating-slang-brands-apps-memes-v1',
    label: 'Myths, Conspiracy Lite, Dating, Slang, Brands, Apps, Memes',
    minPairs: 55,
    shipped: false,
    categories: [
      { id: 'mythical-creatures', minPairs: 10, clueTypes: 'dragons in public-domain art, fossils, landscapes — no living-artist copyrighted monsters unless CC licensed' },
      { id: 'conspiracy-lite', minPairs: 10, clueTypes: 'tin-foil hats, red string boards, night skies — keep it playful, no real-person conspiracy photos' },
      { id: 'dating-bios', minPairs: 10, clueTypes: 'coffee dates, phones, shoes — no dating-app logos, no recognizable faces' },
      { id: 'internet-slang', minPairs: 10, clueTypes: 'keyboards, typography you created, reaction objects — no meme templates that are other people\'s photos' },
      { id: 'brands', minPairs: 5, clueTypes: 'generic shopping bags, receipts, unbranded shelves — never a real logo as the clue' },
      { id: 'mobile-apps', minPairs: 5, clueTypes: 'blank phones, charging cables, app-icon shapes you draw — no Apple, Google, or app trademarks' },
      { id: 'memes-viral', minPairs: 5, clueTypes: 'original typography and object setups — no stolen viral photographs and no living meme faces' },
    ],
  },
]);

export const ALL_WAVE_CATEGORY_IDS = Object.freeze(
  PICTURE_CONTENT_WAVES.flatMap((wave) => wave.categories.map((category) => category.id)),
);
```

- [ ] **Step 1: Write the failing tests**

Create `tests/picture/pictureWaveRegistry.test.mjs`. Import `PICTURE_CONTENT_WAVES` and `ALL_WAVE_CATEGORY_IDS` from `../../src/data/pictureWaveRegistry.js`. Import `CATEGORY_PROMPT_PACKS` from `../../src/data/packs/categoryPromptPacks.js`. Import `DEFAULT_CATEGORIES` from `../../src/data/categories.js`.

Tests:

1. `ALL_WAVE_CATEGORY_IDS` has length 50, every id is unique, and the set equals `CATEGORY_PROMPT_PACKS.map((category) => category.id)` and `DEFAULT_CATEGORIES.map((category) => category.id)`.
2. Every wave has a unique `packId` ending in `-v1`, a `minPairs` that equals the sum of its category `minPairs`, and `shipped` is boolean.
3. For each wave with `shipped === true` (none at first), `public/assets/graphic-packs/picture/<packId>/manifest.json` exists, `lintManifest` with `checkFiles: true` returns `ok`, and category entry counts meet `minPairs`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/picture/pictureWaveRegistry.test.mjs`

Expected: FAIL because `src/data/pictureWaveRegistry.js` does not exist.

- [ ] **Step 3: Add the registry file exactly as specified**

Create `src/data/pictureWaveRegistry.js` with the object above. Do not mark any wave `shipped: true` in this task.

- [ ] **Step 4: Re-run the tests**

```bash
node --test tests/picture/pictureWaveRegistry.test.mjs
npm test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/pictureWaveRegistry.js tests/picture/pictureWaveRegistry.test.mjs
git commit -m "feat: register Flash Frame waves for all 50 Hot Seat categories"
```

---

### Task 8: Wave playbook and docs

**Files:**
- Create: `docs/picture-rights/WAVE_PLAYBOOK.md`
- Modify: `src/data/README.md` (picture DLC section)
- Modify: `tools/dlc-import-template/docs/picture-manifest.schema.example.json` so `mainMediaFile` allows `.jpg`, `.jpeg`, `.png`, and `.webp`, and so `sourceMain` / `sourceImposter` include the new license fields

- [ ] **Step 1: Write the playbook**

`docs/picture-rights/WAVE_PLAYBOOK.md` must include:

1. Branch name `cursor/picture-clues-wave-NN`.
2. Copy `tools/royalty-free-import-template/picture-import.spec.example.json` to `tools/royalty-free-import-template/wave-NN.spec.json` and fill one entry per target pair, with `groupId` set to the exact category id.
3. Preferred import: `npm run dlc:import-picture-pack -- --spec tools/royalty-free-import-template/wave-NN.spec.json --provider wikimedia` (or `nasa`, `pexels`, `pixabay`). For Unsplash and Smithsonian, use `mainSource` / `imposterSource` after a person has opened the source page.
4. Visual review of every image: no living face as the subject, no editorial watermark, no trademark as the clue, no denylisted landmark, file under 800 KB.
5. `npm run dlc:sync-picture-manifests && npm run dlc:lint-picture-manifests && npm test`.
6. Set `shipped: true` on that wave in `src/data/pictureWaveRegistry.js` only after lint is green.
7. Local commit, then wait for Jubba's push approval. One wave per PR.

Also document the safe-clue rules from the sourcing plan and the sample URLs already verified on 29 Nov 2026 (Europe/London): Colosseum CC0, Statue of Liberty NPS PD, Taj Mahal CC BY 4.0 Vyacheslav Argenberg, Darwin 1868 PD, Lincoln 1863 PD, Marie Curie c.1900 (keep "Collection Guy et Marie José Pallardy"), Lion Namibia CC BY 2.0 Kevin Pluck, Hubble Pillars 2014 NASA/ESA/Hubble Heritage, pizza CC BY-SA 2.0 DE Jakob Dettner (prefer a CC BY substitute if found).

- [ ] **Step 2: Update the schema example and data README**

The schema example currently requires `.png` only; live packs use `.jpg`. Fix that mismatch in the same change.

- [ ] **Step 3: Commit**

```bash
git add docs/picture-rights/WAVE_PLAYBOOK.md src/data/README.md \
  tools/dlc-import-template/docs/picture-manifest.schema.example.json
git commit -m "docs: add Flash Frame wave playbook and license schema"
```

This is the last foundation task. After Jubba approves, push `cursor/picture-clues-foundation` and open a PR. Do not start wave content on the same branch.

---

## Content waves (Tasks 9-20)

Each wave is its own feature branch, its own pack under `public/assets/graphic-packs/picture/<packId>/`, and its own pull request. Do not combine waves. Existing `core-v1` coverage is extra, not a substitute for the wave pack.

For every wave, follow this exact sequence.

**Files:**
- Create: `tools/royalty-free-import-template/wave-NN.spec.json`
- Create: `public/assets/graphic-packs/picture/<packId>/manifest.json`, `images/`, and `import-attribution.json`
- Modify: `src/data/pictureWaveRegistry.js` (`shipped: true` for that wave only)
- Modify: `src/data/generatedPictureDlcManifests.js` (via `npm run dlc:sync-picture-manifests`)
- Test: `tests/picture/pictureWaveRegistry.test.mjs` (already asserts shipped waves)

- [ ] **Step 1: Branch and fail the shipped-wave test first**

```bash
git checkout main
git pull --ff-only
git checkout -b cursor/picture-clues-wave-NN
```

Temporarily set `shipped: true` on that wave in `src/data/pictureWaveRegistry.js` and run:

```bash
node --test tests/picture/pictureWaveRegistry.test.mjs
```

Expected: FAIL because the pack is missing or lint fails. Then set `shipped` back to `false` until Step 3, or leave it true only if you will finish the pack in the same working session.

- [ ] **Step 2: Source and import**

Write the spec with at least `minPairs` entries per category, following the `clueTypes` string in the registry. Import with the Task 6 importer. Review every image on disk. Replace anything that shows a living face as the subject, a trademark as the clue, a denylisted landmark, or Editorial Use Only marking.

- [ ] **Step 3: Sync, enable, and verify**

```bash
npm run dlc:sync-picture-manifests
```

Set `shipped: true` for that wave only.

```bash
npm run dlc:lint-picture-manifests
node --test tests/picture/pictureWaveRegistry.test.mjs
npm test
npx vite build
```

Expected: lint `OK`; wave test PASS; `npm test` PASS; Vite build succeeds. Confirm Settings would list any new CC BY / NASA attributions.

- [ ] **Step 4: Commit and stop**

```bash
git add public/assets/graphic-packs/picture/<packId> \
  tools/royalty-free-import-template/wave-NN.spec.json \
  src/data/pictureWaveRegistry.js src/data/generatedPictureDlcManifests.js
git commit -m "feat: add Flash Frame wave NN (<pack label>)"
```

Do not push until Jubba approves. Then open one PR for that wave only.

### Task 9: Wave 1 — Science and Historical Figures

`packId`: `wave-01-science-history-v1`. 20 pairs. Historical figures may use the already verified Darwin, Lincoln, and Curie pages. Science may use the Hubble Pillars page (credit NASA/ESA/Hubble Heritage). No Einstein. No living scientists.

### Task 10: Wave 2 — Places and Animals expansion

`packId`: `wave-02-places-animals-v1`. 20 pairs. Places may use the already verified Colosseum, Statue of Liberty, and Taj Mahal pages. Animals may use the Namibia lion (CC BY 2.0, Kevin Pluck). No night Eiffel lighting, no Atomium, no Hollywood Sign.

### Task 11: Wave 3 — Food, Jobs, Hobbies, Fashion Fails

`packId`: `wave-03-food-jobs-hobbies-fashion-v1`. 40 pairs. Food may start from a pizza or similar dish; prefer CC BY over CC BY-SA if a substitute is found. Fashion: no living models, no brand logos.

### Task 12: Wave 4 — Cars, Travel Disasters, Party, Festivals

`packId`: `wave-04-cars-travel-party-festivals-v1`. 40 pairs. No manufacturer logo close-ups, no airline trademarks as the subject.

### Task 13: Wave 5 — Superstitions, School, Roommate Chaos, Weird

`packId`: `wave-05-superstitions-school-roommate-weird-v1`. 40 pairs. No school-brand marks, no living oddity celebrities, no medical gore.

### Task 14: Wave 6 — Art, Books, Pic & Mix, History props

`packId`: `wave-06-art-books-picmix-history-v1`. 40 pairs. The `celebrities` category in this wave is historical portraits and vacant-stage props only. No living-celebrity photos. No current book-cover art.

### Task 15: Wave 7 — Sports, Music, Tech, Theatre

`packId`: `wave-07-sports-music-tech-theatre-v1`. 40 pairs. Music uses instruments and empty venues, not album covers (the quarantined pack is not re-shipped here). No living player or performer likeness, no league or platform logos as the subject.

### Task 16: Wave 8 — Movies, TV, Games, Toys

`packId`: `wave-08-movies-tv-games-toys-v1`. 40 pairs. No poster art, no show stills, no box art, no LEGO / Barbie or similar marks.

### Task 17: Wave 9 — Wrestling, UFC, Motorsport, Comedy, Game Shows, Horror

`packId`: `wave-09-combat-comedy-gameshows-horror-v1`. 60 pairs (largest wave). You may split sourcing into two local commits on the same branch, but keep a single pack and a single PR. No WWE / UFC marks, no fighter or comedian likeness, no film stills.

### Task 18: Wave 10 — Musicals, Eurovision, Bands, Nerd Culture

`packId`: `wave-10-musicals-eurovision-bands-nerd-v1`. 40 pairs. No official Eurovision logo, no living band members, no franchise marks.

### Task 19: Wave 11 — Anime, Cartoons, Comics, Nostalgia, Board Games

`packId`: `wave-11-anime-cartoons-comics-nostalgia-boardgames-v1`. 50 pairs. No copyrighted character art, no Marvel / DC / manga pages, no published board-game art.

### Task 20: Wave 12 — Myths, Conspiracy Lite, Dating, Slang, Brands, Apps, Memes

`packId`: `wave-12-myths-conspiracy-dating-slang-brands-apps-memes-v1`. 55 pairs (`brands`, `mobile-apps`, and `memes-viral` are 5 each). Never use a real logo or a stolen viral photograph as the clue. After this wave, every Hot Seat category id must appear in a shipped pack, and `tests/picture/pictureWaveRegistry.test.mjs` must pass with all twelve `shipped: true`.

---

## Verification cheat sheet

Run from the repo root (`/tmp/pof` in this planning environment; use the agent's checkout during implementation):

```bash
node --test tests/picture/pictureManifestLicense.test.mjs
node --test tests/picture/pictureLicenseCredits.test.mjs
node --test tests/picture/importPicturePackLicense.test.mjs
node --test tests/picture/pictureWaveRegistry.test.mjs
npm test
npm run dlc:lint-picture-manifests
npm run dlc:sync-picture-manifests
npx vite build
```

Do not add live HTTP calls to the test suite. Do not commit `scripts/royaltyFreeApiKeys.local.json` or environment keys.

## Self-review

- Spec coverage: schema and lint (Tasks 1, 5), credits UI (Tasks 2-3), hygiene of the three risky shots and the 17-image album pack (Tasks 4-5), importer enhancements (Task 6), and all 50 categories in 12 reviewable waves (Tasks 7-20).
- Placeholder scan: no TBD, TODO, or "add tests later". Paths, enums, test names, and commands are exact.
- Consistency: one license module is shared by lint, sync, credits, and the importer. `shipped` is false until a wave pack exists. Music albums are quarantined, not deleted. Unsplash is manual-URL only.
- Scope: this document is the implementation plan only. It does not edit, commit, or push the PantsOnFire repo. Implementation starts only after Jubba approves this plan in chat and a Cursor cloud agent is assigned the work.
