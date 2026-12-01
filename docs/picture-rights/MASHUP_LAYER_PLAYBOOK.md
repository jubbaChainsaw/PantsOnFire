# Mashup layer playbook

One pack per pull request. This is the Box on Fire layer equivalent of `docs/picture-rights/WAVE_PLAYBOOK.md`.

## 1. Allowed providers and licence types

The launch pack `mashup-core-v1` is 96 image layers plus 6 code tints.

| Slot | Count | Sourcing |
|---|---|---|
| Subject | 30 | Google Noto Emoji 3D, 512px PNG, SIL Open Font License 1.1. |
| Container | 20 | Noto Emoji 3D vessels, each with a front lip masked from the same PNG. |
| Headwear | 20 | Noto Emoji 3D hats and head-worn objects. |
| Held | 20 | Noto Emoji 3D props. |
| Background | 12 | POF-original studio plates: dark purple with a soft radial glow. They are not named in the caption. |
| Tint | 6 | Defined in code, but not applied. Hue shifts do not read as a nameable colour on the Noto 3D art, so captions stay uncoloured. |

Allowed `licenseType` values: `cc0`, `public-domain`, `cc-by`, `pexels`, `pixabay`, `unsplash`, `nasa`, `smithsonian-cc0`, `pof-original`, `ofl-1.1`.

CC BY-SA is banned for layers. A mashup is a composite, and share-alike on that composite is not worth the risk. The importer refuses `cc-by-sa` and the layer lint rejects it.

## 1a. Three-element recipes

Every box shows exactly three memorable things over an uncaptioned studio plate. The recipe changes from box to box:

- subject + container + headwear, for example "A sloth sitting in a cooking pot, wearing sunglasses."
- subject + container + held prop, for example "A robot sitting in a nest, holding a telescope."
- subject + headwear + held prop, with no container, for example "An octopus wearing a sun hat and holding a magic wand."
- two subjects + container, for example "A frog and a panda sharing a bathtub."
- two subjects + held prop, for example "A penguin and a fox with a balloon."

A box never stacks a container with both a hat and a prop. Plural accessories (sunglasses, goggles, headphones, eyeglasses) take no article.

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

`rembg` is only for free-source photo cut-outs. This launch pack does not use it. Foreground layers are the official Noto Emoji 3D PNGs under SIL OFL 1.1. Backgrounds are POF-original. The import spec stays empty so the importer dry run downloads nothing.

## 7. One pack per PR

Local commit first. Push only after Jubba approves, matching `WAVE_PLAYBOOK.md`.
