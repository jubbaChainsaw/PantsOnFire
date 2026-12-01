import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const manifest = JSON.parse(readFileSync(
  path.resolve('public/assets/graphic-packs/mashup/mashup-core-v1/manifest.json'),
  'utf8',
));

function hardHorizontalCut(data, width, height) {
  const start = Math.floor(height * 0.35);
  const end = Math.floor(height * 0.9);
  for (let y = start; y < end; y += 1) {
    let cliff = 0;
    let opaque = 0;
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      const above = data[((y - 1) * width + x) * 4 + 3];
      if (alpha > 200) opaque += 1;
      if (alpha - above > 180) cliff += 1;
    }
    if (opaque > width * 0.3 && cliff > width * 0.3) return y;
  }
  return null;
}

test('container front lips have no hard horizontal alpha seam', async () => {
  const containers = manifest.entries.filter((entry) => entry.slot === 'container' && entry.frontFile);
  assert.ok(containers.length >= 20);
  const seams = [];
  for (const entry of containers) {
    const file = path.resolve('public/assets/graphic-packs/mashup/mashup-core-v1', entry.frontFile);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const row = hardHorizontalCut(data, info.width, info.height);
    if (row !== null) seams.push(`${entry.entryId} row ${row}`);
  }
  assert.deepEqual(seams, []);
});
