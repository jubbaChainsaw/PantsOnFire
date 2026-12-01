# Mashup layer playbook

One pack per pull request. This is the Box on Fire layer equivalent of `docs/picture-rights/WAVE_PLAYBOOK.md`.

## 1. Allowed providers and licence types

The launch pack `mashup-core-v1` is 96 image layers plus 6 code tints.

| Slot | Count | Sourcing |
|---|---|---|
| Subject | 30 | Free cut-outs (CC0, public domain, CC BY, Pixabay, Pexels, NASA, Smithsonian CC0) or POF-original SVG. The launch pack is POF-original bold-outlined cartoons, one distinct character per subject. |
| Container | 20 | About half were planned as POF-original SVG with a separate front rim. The launch pack is all POF-original, each with a matching front rim. |
| Headwear | 20 | POF-original or free cut-outs. Launch pack: POF-original. |
| Held | 20 | POF-original or free cut-outs. Launch pack: POF-original. |
| Background | 12 | NASA, Commons CC0/PD, Pexels, or Pixabay, with no people or signage. Launch pack: POF-original scenes, so they match the stickers. |
| Tint | 6 | Code only (`TINTS`). No files. |

Allowed `licenseType` values: `cc0`, `public-domain`, `cc-by`, `pexels`, `pixabay`, `unsplash`, `nasa`, `smithsonian-cc0`, `pof-original`.

CC BY-SA is banned for layers. A mashup is a composite, and share-alike on that composite is not worth the risk. The importer refuses `cc-by-sa` and the layer lint rejects it.

## 2. Banned content

No real people, living or dead, and no statues of real people. No brand logos, trademarks, or brand-shaped products. No copyrighted characters. No weapons, alcohol, drugs, blood, nudity, flags, religious symbols, or national or ethnic costume. No paid stock. No AI-generated images. No spend.

## 3. Per-layer checklist

- Source page saved, or marked `pof-original` when the art was drawn for Pants on Fire.
- Licence URL and contributor filled in. POF-original uses contributor "Pants on Fire" and licence "POF original artwork".
- `rightsNotes` says how the background was removed, or that the art was drawn flat with no background.
- No people, faces of real people, logos, text, or watermarks visible at 100%.
- CC BY layers, if any are added later, set `attributionRequired: true` and say "background removed, resized" in `attributionText`.

## 4. Art rules for POF-original SVGs

Flat colours. No text. No brand-like shapes. No baked-in outline: the runtime sticker filter adds the white edge and the shadow. Containers that should look filled get a separate `-front.svg` rim at the same pixel size as the back.

## 5. Setting anchors

Run `npm run dev` and open `/?pofDevPreview=boxonfire&view=anchors` and `view=sheet`. Adjust `anchors`, `seat`, `grip`, `scale`, `heightFrac`, and `widthFrac` until hats sit on heads and subjects sit inside containers. Then lint and sync again.

## 6. Commands

```bash
npm run dlc:import-mashup-layers -- --spec tools/mashup-layer-import/mashup-core-v1.spec.json --out public/assets/graphic-packs/mashup/mashup-core-v1/layers --dry-run
rembg i in.png out.png
npm run dlc:rasterize-mashup-art
npm run dlc:lint-mashup-layers
npm run dlc:sync-mashup-layers
```

`rembg` is only for free-source cut-outs. This launch pack has none, so the import spec's `entries` array is empty and the dry run downloads nothing.

## 7. One pack per PR

Local commit first. Push only after Jubba approves, matching `WAVE_PLAYBOOK.md`.
