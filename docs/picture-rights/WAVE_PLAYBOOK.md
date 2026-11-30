# Flash Frame content wave playbook

This playbook covers how each Flash Frame **content wave** is sourced, imported, reviewed, linted, and shipped. It applies to waves defined in `src/data/pictureWaveRegistry.js` (`wave-01` … `wave-12`). Foundation work lives on `cursor/picture-clues-foundation`; each wave is its own feature branch and its own pull request.

**Do not combine waves.** One branch, one pack under `public/assets/graphic-packs/picture/<packId>/`, one PR.

---

## 1. Branch and spec

1. **Branch name:** `cursor/picture-clues-wave-NN` (replace `NN` with the wave number, e.g. `01`).

   ```bash
   git checkout main
   git pull --ff-only
   git checkout -b cursor/picture-clues-wave-NN
   ```

2. **Import spec:** Copy `tools/royalty-free-import-template/picture-import.spec.example.json` to:

   `tools/royalty-free-import-template/wave-NN.spec.json`

   Fill **one entry per target main/imposter pair**. Set `groupId` to the **exact** Hot Seat category id from the wave row in `pictureWaveRegistry.js` (for example `science`, `places`, `historical-figures`). Respect each category’s `minPairs` and `clueTypes` guidance in the registry.

---

## 2. Import providers

### Automated import (preferred)

```bash
npm run dlc:import-picture-pack -- \
  --spec tools/royalty-free-import-template/wave-NN.spec.json \
  --provider wikimedia
```

Use `--provider nasa`, `--provider pexels`, or `--provider pixabay` when that source is the better fit for the entry. Set API keys via `PEXELS_API_KEY` and `PIXABAY_API_KEY` when using those providers.

The importer downloads images, writes `manifest.json`, `import-attribution.json`, and runs sync + lint when configured.

### Unsplash and Smithsonian (manual only)

**Do not call the Unsplash API.** For Unsplash and Smithsonian Open Access, a human must open the source page, confirm the license, and download the file. Then fill **`mainSource`** and **`imposterSource`** on the spec entry (or place files and metadata manually) before running the importer or finishing the manifest by hand.

Every `sourceMain` / `sourceImposter` block in the shipped manifest must include a valid **`licenseType`** (see schema and lint). Editorial-only stock is never allowed.

---

## 3. Visual and rights review (every image)

Before you enable a wave, open each file on disk and reject or replace anything that:

| Rule | Action |
| --- | --- |
| Living person as the **subject** | Replace with PD portrait, object, location, or silhouette |
| Editorial watermark or “Editorial Use Only” | Reject |
| Trademark as the clue (logo is the answer) | Crop, substitute, or pick another image |
| Denylisted landmark / publicity risk | See safe-clue rules below |
| File size | Under **800 KB** per image (lint enforces this) |

Also confirm `subjectRights`, `license`, `licenseUrl`, and `sourcePageUrl` match the source page.

---

## 4. Safe-clue rules (from sourcing plan)

These rules come from [docs/superpowers/specs/2026-11-29-picture-clues-sourcing-plan.md](../superpowers/specs/2026-11-29-picture-clues-sourcing-plan.md). A CC0 or Commons license clears **copyright** only; it does not clear publicity, trademarks, or estate-controlled likenesses.

- **Celebrities:** Use public-domain historical portraits, props, or locations — not living faces. Text prompts may still name modern stars.
- **Landmarks:** Daytime exterior photos of old landmarks are usually fine if the **photo** is properly licensed. Avoid night-lit Eiffel Tower (SETE lighting rights), Atomium (permission required), and commercial use of the Hollywood Sign trademark.
- **Science / estates:** Prefer NASA imagery with NASA credit lines. Avoid Einstein busts and other estate-controlled likenesses flagged in the plan.
- **Brands / apps / memes:** Do not use logos or trademarked characters as the literal clue; use unbranded objects or designed typography instead.
- **Prefer:** CC0, public domain, CC BY, Unsplash License, Pexels, Pixabay, NASA. Use CC BY-SA only when the image is worth the extra attribution and share-alike handling.

---

## 5. Verified sample URLs (29 Nov 2026, Europe/London)

Examples only — not a commitment to ship these exact files. Full URLs from section 4 of the sourcing plan:

| Subject | License | URL |
| --- | --- | --- |
| Colosseum (Places) | CC0 — Jace Grandinetti | https://commons.wikimedia.org/wiki/File:Rome_colesium_(Unsplash).jpg |
| Statue of Liberty (Places) | US public domain (NPS) | https://commons.wikimedia.org/wiki/File:Statue_of_Liberty_National_Monument_STLI2258.jpg |
| Taj Mahal (Places) | CC BY 4.0 — Vyacheslav Argenberg | https://commons.wikimedia.org/wiki/File:Taj_Mahal_Mausoleum,_Agra,_India.jpg |
| Charles Darwin (Historical Figures / Science) | Public domain — Julia Margaret Cameron, 1868 | https://commons.wikimedia.org/wiki/File:Charles_Darwin_photograph_by_Julia_Margaret_Cameron,_1868.jpg |
| Abraham Lincoln (Historical Figures) | Public domain — Alexander Gardner, 1863 | https://commons.wikimedia.org/wiki/File:Abraham_Lincoln_O-77_matte_collodion_print.jpg |
| Marie Curie (Historical Figures / Science) | Public domain c.1900 — keep credit **Collection Guy et Marie José Pallardy** | https://commons.wikimedia.org/wiki/File:Marie_Curie,_portrait,_1900.jpg |
| Lion (Animals) | CC BY 2.0 — Kevin Pluck | https://commons.wikimedia.org/wiki/File:Lion_waiting_in_Namibia.jpg |
| Hubble Pillars of Creation (Science) | NASA — credit NASA, ESA, Hubble Heritage Team | https://science.nasa.gov/asset/hubble/2014-hubble-wfc3uvis-image-of-m16/ |
| Homemade pizza (Food) | CC BY-SA 2.0 DE — Jakob Dettner (prefer a CC BY substitute if found) | https://commons.wikimedia.org/wiki/File:Pizza.jpg |

Pattern reference for Places without night-lighting risk: `core-v1` `places-01-main.jpg` (Eiffel souvenir on map, Pixabay) — https://pixabay.com/photos/eiffel-tower-france-landmark-map-1839974/

---

## 6. Sync, lint, test, ship flag

Run in order:

```bash
npm run dlc:sync-picture-manifests
npm run dlc:lint-picture-manifests
npm test
```

- Lint must be **green** before you set **`shipped: true`** for **that wave only** in `src/data/pictureWaveRegistry.js`.
- Shipped waves are asserted in `tests/picture/pictureWaveRegistry.test.mjs` (pack must exist and pass lint).

Optional during wave work: temporarily set `shipped: true` to see the wave test fail before the pack exists, then set back to `false` until the pack is complete.

---

## 7. Commit and push policy

1. **Local commit** on `cursor/picture-clues-wave-NN` with pack assets, spec, registry, and generated `src/data/generatedPictureDlcManifests.js`.

   Example message: `feat: add Flash Frame wave NN (<pack label>)`

2. **Wait for Jubba’s push approval** before `git push`.
3. **One wave per PR** — do not stack multiple waves in one pull request.

---

## 8. Quick checklist

- [ ] Branch `cursor/picture-clues-wave-NN`
- [ ] `wave-NN.spec.json` with correct `groupId` per category id
- [ ] Import with `--provider wikimedia` / `nasa` / `pexels` / `pixabay`, or manual sources for Unsplash / Smithsonian
- [ ] Visual review passed (faces, watermarks, trademarks, denylist, &lt; 800 KB)
- [ ] `npm run dlc:sync-picture-manifests && npm run dlc:lint-picture-manifests && npm test` green
- [ ] `shipped: true` only after lint green
- [ ] Local commit; push only after approval