#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

async function main() {
  const input = path.resolve(arg('--in', 'tools/mashup-art/svg'));
  const output = path.resolve(arg('--out', 'public/assets/graphic-packs/mashup/mashup-core-v1/layers'));
  const size = Math.max(512, Number(arg('--size', '768')) || 768);
  fs.mkdirSync(output, { recursive: true });
  const files = fs.readdirSync(input).filter((f) => f.endsWith('.svg')).sort();
  const dims = {};
  for (const file of files.filter((f) => !f.endsWith('-front.svg'))) {
    const id = path.basename(file, '.svg');
    const meta = await sharp(path.join(input, file), { density: 300 }).metadata();
    const scale = size / Math.max(meta.width, meta.height);
    dims[id] = { width: Math.round(meta.width * scale), height: Math.round(meta.height * scale) };
    await sharp(path.join(input, file), { density: 300 })
      .resize(dims[id].width, dims[id].height)
      .png({ compressionLevel: 9 })
      .toFile(path.join(output, `${id}.png`));
    console.log(`[rasterizeMashupArt] ${id}.png ${dims[id].width}x${dims[id].height}`);
  }
  for (const file of files.filter((f) => f.endsWith('-front.svg'))) {
    const id = path.basename(file, '-front.svg');
    if (!dims[id]) {
      console.error(`[rasterizeMashupArt] ${file} has no matching ${id}.svg`);
      process.exitCode = 1;
      continue;
    }
    await sharp(path.join(input, file), { density: 300 })
      .resize(dims[id].width, dims[id].height, { fit: 'fill' })
      .png({ compressionLevel: 9 })
      .toFile(path.join(output, `${id}-front.png`));
    console.log(`[rasterizeMashupArt] ${id}-front.png`);
  }
}

main().catch((error) => {
  console.error(`[rasterizeMashupArt] ${error.message}`);
  process.exit(1);
});
