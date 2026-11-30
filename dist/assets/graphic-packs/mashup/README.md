# Mashup layer packs

Box on Fire layer banks live here, one directory per pack:

```
public/assets/graphic-packs/mashup/<packId>/manifest.json
public/assets/graphic-packs/mashup/<packId>/layers/...
```

`category` must be `mashup-layers`. These packs are separate from Flash Frame picture packs.

## Slots

| Slot | entryId prefix | Image |
| --- | --- | --- |
| background | `bg-` | JPEG or WebP, at least 1024 px wide, 8–800 KB |
| container | `ct-` | PNG or WebP with alpha, long side at least 512 px, 2–400 KB |
| subject | `sb-` | PNG or WebP with alpha, long side at least 512 px, 2–400 KB |
| headwear | `hw-` | PNG or WebP with alpha, long side at least 512 px, 2–400 KB |
| held | `hd-` | PNG or WebP with alpha, long side at least 512 px, 2–400 KB |

Containers need a `relation` and a non-empty `holds` list drawn from `tiny`, `small`, `medium`, and `large`. A container may also set `frontFile` to a second cut-out of the same pixel size. Background `scenePhrase` values start with a place preposition such as `on `, `in `, `at `, `under `, or `inside `. `normality` is an integer from 0 to 3. Anchor, seat, and grip points use `x` and `y` in the 0–1 range.

## Rights

Every entry has one `source`.

- Allowed `licenseType` values: `cc0`, `public-domain`, `cc-by`, `unsplash`, `pexels`, `pixabay`, `nasa`, `smithsonian-cc0`, and `pof-original`.
- `cc-by-sa` is rejected. A mashup is an adaptation, and share-alike on a composite is out of scope for v1.
- `subjectRights` must be `none`.
- In-house art uses provider `pof-original`, licenseType `pof-original`, contributor `Pants on Fire`, and `attributionRequired: false`.
- The picture-pack denylist still applies to nouns, scene phrases, and source text.

## Commands

```bash
npm run dlc:lint-mashup-layers
npm run dlc:sync-mashup-layers
```

Sync writes `src/data/generatedMashupLayerManifests.js`. With no manifests, that module exports an empty array. Edit the pack `manifest.json` files, then run sync again. Do not edit the generated module by hand.
