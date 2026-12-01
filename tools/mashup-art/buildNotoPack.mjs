/**
 * Download official Noto Emoji 3D 512px PNGs and publish them as mashup layers.
 * Backgrounds are written separately by buildAtmosphere.mjs.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve('public/assets/graphic-packs/mashup/mashup-core-v1');
const LAYERS = path.join(ROOT, 'layers');
const BASE = 'https://raw.githubusercontent.com/googlefonts/noto-emoji/main/3D/png/512/';
const STAGE_W = 100;
const STAGE_H = 75;
const CONTAINER_BOTTOM = 0.96 * STAGE_H;
const LARGE_SH = 0.56 * STAGE_H;
const BASE_Y = 0.96;

const source = (code) => ({
  provider: 'noto-emoji',
  providerId: `emoji_u${code}`,
  contributor: 'Google LLC',
  sourcePageUrl: 'https://github.com/googlefonts/noto-emoji',
  license: 'SIL Open Font License 1.1',
  licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
  licenseType: 'ofl-1.1',
  attributionRequired: true,
  attributionText: 'Noto Emoji 3D by Google LLC. Copyright 2013 Google LLC. Licensed under the SIL Open Font License, Version 1.1.',
  subjectRights: 'none',
  rightsNotes: 'Official 512px Noto Emoji 3D PNG from googlefonts/noto-emoji. Transparent padding cropped. No recolouring.',
});

const subjects = [
  ['sb-trex', '1f996', 'T-rex', 'a', 'large'],
  ['sb-sauropod', '1f995', 'sauropod', 'a', 'large'],
  ['sb-unicorn', '1f984', 'unicorn', 'a', 'large'],
  ['sb-octopus', '1f419', 'octopus', 'an', 'medium'],
  ['sb-sloth', '1f9a5', 'sloth', 'a', 'medium'],
  ['sb-flamingo', '1f9a9', 'flamingo', 'a', 'medium'],
  ['sb-frog', '1f438', 'frog', 'a', 'small'],
  ['sb-fox', '1f98a', 'fox', 'a', 'medium'],
  ['sb-otter', '1f9a6', 'otter', 'an', 'medium'],
  ['sb-hedgehog', '1f994', 'hedgehog', 'a', 'small'],
  ['sb-raccoon', '1f99d', 'raccoon', 'a', 'medium'],
  ['sb-penguin', '1f427', 'penguin', 'a', 'medium'],
  ['sb-parrot', '1f99c', 'parrot', 'a', 'medium'],
  ['sb-rabbit', '1f430', 'rabbit', 'a', 'medium'],
  ['sb-seal', '1f9ad', 'seal', 'a', 'medium'],
  ['sb-panda', '1f43c', 'panda', 'a', 'medium'],
  ['sb-elephant', '1f418', 'elephant', 'an', 'large'],
  ['sb-whale', '1f433', 'whale', 'a', 'large'],
  ['sb-owl', '1f989', 'owl', 'an', 'medium'],
  ['sb-peacock', '1f99a', 'peacock', 'a', 'medium'],
  ['sb-llama', '1f999', 'llama', 'a', 'large'],
  ['sb-giraffe', '1f992', 'giraffe', 'a', 'large'],
  ['sb-crocodile', '1f40a', 'crocodile', 'a', 'large'],
  ['sb-crab', '1f980', 'crab', 'a', 'small'],
  ['sb-snail', '1f40c', 'snail', 'a', 'small'],
  ['sb-bee', '1f41d', 'honeybee', 'a', 'small'],
  ['sb-ghost', '1f47b', 'ghost', 'a', 'medium'],
  ['sb-robot', '1f916', 'robot', 'a', 'medium'],
  ['sb-alien', '1f47d', 'alien', 'an', 'medium'],
  ['sb-teddy', '1f9f8', 'teddy bear', 'a', 'medium'],
];

const containers = [
  ['ct-bathtub', '1f6c1', 'bathtub', 'a', 'sitting in', 0.5],
  ['ct-canoe', '1f6f6', 'canoe', 'a', 'sitting in', 0.5],
  ['ct-basket', '1f9fa', 'basket', 'a', 'sitting in', 0.5],
  ['ct-boot', '1f97e', 'hiking boot', 'a', 'standing in', 0.4],
  ['ct-shoe', '1f45f', 'running shoe', 'a', 'standing in', 0.38],
  ['ct-bucket', '1faa3', 'bucket', 'a', 'sitting in', 0.5],
  ['ct-pot', '1fab4', 'flowerpot', 'a', 'sitting in', 0.5],
  ['ct-bowl', '1f963', 'bowl', 'a', 'sitting in', 0.5],
  ['ct-teacup', '1f375', 'teacup', 'a', 'sitting in', 0.48],
  ['ct-cart', '1f6d2', 'shopping cart', 'a', 'sitting in', 0.5],
  ['ct-box', '1f4e6', 'parcel', 'a', 'sitting in', 0.5],
  ['ct-toilet', '1f6bd', 'toilet', 'a', 'sitting in', 0.48],
  ['ct-bin', '1f5d1', 'wastebasket', 'a', 'sitting in', 0.5],
  ['ct-boat', '26f5', 'sailboat', 'a', 'sitting in', 0.5],
  ['ct-trophy', '1f3c6', 'trophy', 'a', 'sitting in', 0.5],
  ['ct-amphora', '1f3fa', 'amphora', 'an', 'sitting in', 0.5],
  ['ct-case', '1f9f3', 'suitcase', 'a', 'sitting in', 0.5],
  ['ct-stew', '1f372', 'cooking pot', 'a', 'sitting in', 0.5],
  ['ct-fondue', '1fad5', 'fondue pot', 'a', 'sitting in', 0.5],
  ['ct-nest', '1faba', 'nest', 'a', 'sitting in', 0.5],
];

const hats = [
  ['hw-top-hat', '1f3a9', 'top hat', 'a'],
  ['hw-crown', '1f451', 'crown', 'a'],
  ['hw-grad', '1f393', 'graduation cap', 'a'],
  ['hw-rescue', '26d1', 'rescue helmet', 'a'],
  ['hw-cap', '1f9e2', 'billed cap', 'a'],
  ['hw-sun', '1f452', "woman's hat", 'a'],
  ['hw-helmet', '1fa96', 'military helmet', 'a'],
  ['hw-bow', '1f380', 'ribbon bow', 'a'],
  ['hw-glasses', '1f453', 'pair of eyeglasses', 'a'],
  ['hw-shades', '1f576', 'sunglasses', 'a'],
  ['hw-goggles', '1f97d', 'goggles', 'a'],
  ['hw-phones', '1f3a7', 'headphones', 'a'],
  ['hw-scarf', '1f9e3', 'scarf', 'a'],
  ['hw-popper', '1f389', 'party popper', 'a'],
  ['hw-confetti', '1f38a', 'confetti ball', 'a'],
  ['hw-mask', '1f93f', 'diving mask', 'a'],
  ['hw-blossom', '1f338', 'cherry blossom', 'a'],
  ['hw-sunflower', '1f33b', 'sunflower', 'a'],
  ['hw-hibiscus', '1f33a', 'hibiscus', 'a'],
  ['hw-rosette', '1f3f5', 'rosette', 'a'],
];

const held = [
  ['hd-balloon', '1f388', 'balloon', 'a'],
  ['hd-brolly', '2602', 'umbrella', 'an'],
  ['hd-scope', '1f52d', 'telescope', 'a'],
  ['hd-mug', '2615', 'steaming mug', 'a'],
  ['hd-spoon', '1f944', 'spoon', 'a'],
  ['hd-racket', '1f3be', 'tennis racket', 'a'],
  ['hd-broom', '1f9f9', 'broom', 'a'],
  ['hd-guitar', '1f3b8', 'guitar', 'a'],
  ['hd-trumpet', '1f3ba', 'trumpet', 'a'],
  ['hd-lolly', '1f36d', 'lollipop', 'a'],
  ['hd-wand', '1fa84', 'magic wand', 'a'],
  ['hd-mic', '1f3a4', 'microphone', 'a'],
  ['hd-torch', '1f526', 'flashlight', 'a'],
  ['hd-glass', '1f50d', 'magnifying glass', 'a'],
  ['hd-rose', '1f339', 'rose', 'a'],
  ['hd-kite', '1fa81', 'kite', 'a'],
  ['hd-book', '1f4d6', 'book', 'a'],
  ['hd-drum', '1f941', 'drum', 'a'],
  ['hd-yoyo', '1fa80', 'yo-yo', 'a'],
  ['hd-camera', '1f4f7', 'camera', 'a'],
];

async function download(code) {
  const names = [`emoji_u${code}.png`, `emoji_u${code}_fe0f.png`];
  for (const name of names) {
    const response = await fetch(`${BASE}${name}`, { redirect: 'follow' });
    if (response.ok) return { name, bytes: Buffer.from(await response.arrayBuffer()) };
  }
  throw new Error(`missing Noto 3D PNG for ${code}`);
}

async function boundsOf(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 10;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(info.width, maxX + 1 + pad);
  const bottom = Math.min(info.height, maxY + 1 + pad);
  return { left, top, width: right - left, height: bottom - top };
}

async function fittedPng(buffer) {
  const box = await boundsOf(buffer);
  const extracted = await sharp(buffer).extract(box).png().toBuffer();
  const meta = await sharp(extracted).metadata();
  const long = Math.max(meta.width, meta.height);
  const scale = 512 / long;
  const width = Math.max(1, Math.round(meta.width * scale));
  const height = Math.max(1, Math.round(meta.height * scale));
  const png = await sharp(extracted).resize(width, height).png({ compressionLevel: 9 }).toBuffer();
  return { png, width, height };
}

async function frontLip(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cut = Math.round(info.height * 0.72);
  const feather = 20;
  const fadeStart = Math.max(0, cut - feather);
  for (let y = 0; y < info.height; y += 1) {
    const coverage = y < fadeStart ? 0 : (y >= cut ? 1 : (y - fadeStart) / feather);
    if (coverage === 1) continue;
    for (let x = 0; x < info.width; x += 1) {
      const index = (y * info.width + x) * 4 + 3;
      data[index] = Math.round(data[index] * coverage);
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
}

async function headAndHold(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let headX = 0;
  let headY = 0;
  let headN = 0;
  let holdX = info.width;
  let holdY = info.height * 0.5;
  let found = false;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] <= 16) continue;
      if (y <= info.height * 0.3) {
        headX += x;
        headY += y;
        headN += 1;
      }
      if (y > info.height * 0.34 && y < info.height * 0.7 && x < holdX) {
        holdX = x;
        holdY = y;
        found = true;
      }
    }
  }
  return {
    head: {
      x: Number((headN ? headX / headN / info.width : 0.5).toFixed(3)),
      y: Number((headN ? headY / headN / info.height : 0.18).toFixed(3)),
      angle: 0,
    },
    hold: {
      x: Number((found ? Math.min(0.46, (holdX + 6) / info.width) : 0.3).toFixed(3)),
      y: Number((found ? holdY / info.height : 0.52).toFixed(3)),
    },
  };
}

function seatFor(width, height, seatX) {
  const aspect = height / width;
  const widthFrac = Number(Math.min(0.84, Math.max(0.32, 52 / (STAGE_W * aspect))).toFixed(3));
  const ch = widthFrac * STAGE_W * aspect;
  const ctTop = CONTAINER_BOTTOM - ch;
  const minSeat = (5 + BASE_Y * LARGE_SH - ctTop) / ch;
  return {
    widthFrac,
    seat: {
      x: seatX,
      y: Number(Math.min(0.72, Math.max(0.46, minSeat, 0.52)).toFixed(3)),
    },
  };
}

const backgrounds = JSON.parse(readFileSync(path.join('tools/mashup-art/atmosphere-manifest.json'), 'utf8'));

mkdirSync(LAYERS, { recursive: true });
const kept = new Set(backgrounds.map((entry) => path.basename(entry.file)));
const entries = [...backgrounds];
const failures = [];

async function publish(kind, row) {
  try {
    const got = await download(row[1]);
    const fitted = await fittedPng(got.bytes);
    const fileName = `emoji_u${row[1]}.png`;
    writeFileSync(path.join(LAYERS, fileName), fitted.png);
    kept.add(fileName);
    const base = {
      entryId: row[0],
      file: `layers/${fileName}`,
      width: fitted.width,
      height: fitted.height,
      normality: 1,
      tags: [],
      incompatibleTags: [],
      source: { ...source(row[1]), providerId: got.name.replace('.png', '') },
    };
    if (kind === 'subject') {
      const points = await headAndHold(fitted.png);
      const heightFrac = { large: 0.58, medium: 0.5, small: 0.42 }[row[4]];
      entries.push({
        ...base,
        slot: 'subject',
        noun: row[2],
        article: row[3],
        sizeClass: row[4],
        tintable: true,
        heightFrac,
        anchors: { head: points.head, hold: points.hold, base: { x: 0.5, y: BASE_Y } },
        tags: ['creature'],
      });
    } else if (kind === 'container') {
      const lip = await frontLip(fitted.png);
      const frontName = `emoji_u${row[1]}-front.png`;
      writeFileSync(path.join(LAYERS, frontName), lip);
      kept.add(frontName);
      const placed = seatFor(fitted.width, fitted.height, row[5]);
      entries.push({
        ...base,
        slot: 'container',
        noun: row[2],
        article: row[3],
        relation: row[4],
        holds: ['small', 'medium', 'large'],
        seat: placed.seat,
        widthFrac: placed.widthFrac,
        frontFile: `layers/${frontName}`,
      });
    } else if (kind === 'hat') {
      const aspect = fitted.height / fitted.width;
      entries.push({
        ...base,
        slot: 'headwear',
        noun: row[2],
        article: row[3],
        grip: { x: 0.5, y: 0.78 },
        scale: Number(Math.min(0.92, Math.max(0.4, 16 / (22 * aspect))).toFixed(3)),
      });
    } else {
      const aspect = fitted.height / fitted.width;
      entries.push({
        ...base,
        slot: 'held',
        noun: row[2],
        article: row[3],
        grip: { x: 0.5, y: 0.5 },
        scale: Number(Math.min(0.9, Math.max(0.4, 24 / (22 * aspect))).toFixed(3)),
      });
    }
    console.log('ok', row[0], got.name, fitted.width, fitted.height, fitted.png.length);
  } catch (error) {
    failures.push(`${row[0]} ${row[1]}: ${error.message}`);
  }
}

for (const row of subjects) await publish('subject', row);
for (const row of containers) await publish('container', row);
for (const row of hats) await publish('hat', row);
for (const row of held) await publish('held', row);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

for (const file of readdirSync(LAYERS)) {
  if (!kept.has(file)) rmSync(path.join(LAYERS, file));
}

const manifest = {
  id: 'mashup-core-v1',
  label: 'Box on Fire: core layers',
  category: 'mashup-layers',
  basePath: '/assets/graphic-packs/mashup/mashup-core-v1',
  enabled: true,
  entries,
};
writeFileSync(path.join(ROOT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(path.join(ROOT, 'import-attribution.json'), `${JSON.stringify([{
  provider: 'noto-emoji',
  sourcePageUrl: 'https://github.com/googlefonts/noto-emoji',
  license: 'SIL Open Font License 1.1',
  licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
  copyright: 'Copyright 2013 Google LLC',
  files: entries.filter((entry) => entry.slot !== 'background').map((entry) => entry.source.providerId),
}], null, 2)}\n`);
writeFileSync(
  path.resolve('tools/mashup-layer-import/mashup-core-v1.spec.json'),
  `${JSON.stringify({ packId: 'mashup-core-v1', entries: [] }, null, 2)}\n`,
);
console.log('entries', entries.length, 'failures', failures.length);
