/**
 * Crop each cartoon layer to its ink, then seat subjects inside containers
 * so a full-height character stays on the 4:3 stage.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('public/assets/graphic-packs/mashup/mashup-core-v1');
const manifestPath = path.join(root, 'manifest.json');
const STAGE_W = 100;
const STAGE_H = 75;
const CONTAINER_BOTTOM = 0.96 * STAGE_H;
const LARGE_SH = 0.62 * STAGE_H;
const BASE_Y = 0.97;
const HEAD_CLEARANCE = 5;
const MAX_CONTAINER_H = 58;
const SEAT_X = {
  'ct-shoe': 0.34,
  'ct-boot': 0.36,
  'ct-barrow': 0.46,
  'ct-canoe': 0.48,
  'ct-hammock': 0.5,
};

async function bounds(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;
  let any = false;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] > 12) {
        any = true;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!any) return { left: 0, top: 0, width: info.width, height: info.height, srcW: info.width, srcH: info.height };
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1, srcW: info.width, srcH: info.height };
}

function padded(box, pad) {
  const left = Math.max(0, box.left - pad);
  const top = Math.max(0, box.top - pad);
  const right = Math.min(box.srcW, box.left + box.width + pad);
  const bottom = Math.min(box.srcH, box.top + box.height + pad);
  return { left, top, width: right - left, height: bottom - top };
}

function union(a, b) {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  const right = Math.max(a.left + a.width, b.left + b.width);
  const bottom = Math.max(a.top + a.height, b.top + b.height);
  return { left, top, width: right - left, height: bottom - top, srcW: a.srcW, srcH: a.srcH };
}

async function writeFitted(file, rect) {
  const extracted = await sharp(file).extract(rect).png().toBuffer();
  const meta = await sharp(extracted).metadata();
  const long = Math.max(meta.width, meta.height);
  const scale = 768 / long;
  const width = Math.max(1, Math.round(meta.width * scale));
  const height = Math.max(1, Math.round(meta.height * scale));
  await sharp(extracted).resize(width, height).png().toFile(file);
  return { width, height };
}

async function headAndHold(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let headX = 0;
  let headY = 0;
  let headN = 0;
  let holdX = info.width;
  let holdY = info.height * 0.5;
  let foundHold = false;
  const headLimit = info.height * 0.28;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] <= 12) continue;
      if (y <= headLimit) {
        headX += x;
        headY += y;
        headN += 1;
      }
      if (y > info.height * 0.32 && y < info.height * 0.68 && x < holdX) {
        holdX = x;
        holdY = y;
        foundHold = true;
      }
    }
  }
  return {
    head: {
      x: Number((headN ? headX / headN / info.width : 0.5).toFixed(3)),
      y: Number((headN ? headY / headN / info.height : 0.16).toFixed(3)),
      angle: 0,
    },
    hold: {
      x: Number((foundHold ? Math.min(0.42, (holdX + 8) / info.width) : 0.28).toFixed(3)),
      y: Number((foundHold ? holdY / info.height : 0.52).toFixed(3)),
    },
  };
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const byId = new Map(manifest.entries.map((entry) => [entry.entryId, entry]));

for (const entry of manifest.entries) {
  if (entry.slot === 'background') continue;
  const file = path.join(root, entry.file);
  if (entry.slot === 'container') {
    const front = path.join(root, entry.frontFile);
    const box = padded(union(await bounds(file), await bounds(front)), 18);
    const size = await writeFitted(file, box);
    await writeFitted(front, box);
    entry.width = size.width;
    entry.height = size.height;
    const aspect = size.height / size.width;
    entry.widthFrac = Number(Math.min(0.86, Math.max(0.46, MAX_CONTAINER_H / (STAGE_W * aspect))).toFixed(3));
    const ch = entry.widthFrac * STAGE_W * aspect;
    const ctTop = CONTAINER_BOTTOM - ch;
    const minSeat = (HEAD_CLEARANCE + BASE_Y * LARGE_SH - ctTop) / ch;
    entry.seat = {
      x: SEAT_X[entry.entryId] || 0.5,
      y: Number(Math.min(0.7, Math.max(0.48, minSeat, 0.56)).toFixed(3)),
    };
    continue;
  }
  const box = padded(await bounds(file), 16);
  const size = await writeFitted(file, box);
  entry.width = size.width;
  entry.height = size.height;
  if (entry.slot === 'subject') {
    const points = await headAndHold(file);
    const frac = { large: 0.64, medium: 0.56, small: 0.46 }[entry.sizeClass] || 0.56;
    entry.heightFrac = frac;
    entry.anchors = {
      head: points.head,
      hold: points.hold,
      base: { x: 0.5, y: BASE_Y },
    };
  } else if (entry.slot === 'headwear') {
    const aspect = size.height / size.width;
    entry.grip = { x: 0.5, y: 0.72 };
    entry.scale = Number(Math.min(0.9, Math.max(0.38, 14 / (24 * aspect))).toFixed(3));
  } else if (entry.slot === 'held') {
    const aspect = size.height / size.width;
    entry.grip = { x: 0.5, y: 0.45 };
    entry.scale = Number(Math.min(0.9, Math.max(0.4, 26 / (24 * aspect))).toFixed(3));
  }
}

writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
const clipped = manifest.entries.filter((entry) => entry.slot === 'container').map((entry) => {
  const ch = entry.widthFrac * STAGE_W * (entry.height / entry.width);
  const seatY = CONTAINER_BOTTOM - ch + entry.seat.y * ch;
  const top = seatY - BASE_Y * LARGE_SH;
  return `${entry.entryId} seat ${entry.seat.y} top ${top.toFixed(1)}`;
});
console.log(clipped.join('\n'));
console.log('fitted', manifest.entries.filter((entry) => entry.slot !== 'background').length);
console.log('penguin', {
  heightFrac: byId.get('sb-penguin').heightFrac,
  anchors: byId.get('sb-penguin').anchors,
  size: [byId.get('sb-penguin').width, byId.get('sb-penguin').height],
});
