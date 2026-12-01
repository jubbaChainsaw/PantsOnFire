import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const run = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const SVG = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#f500c8"/></svg>`;

test('rasteriser makes transparent PNGs; front layers match the back size', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pof-raster-'));
  const input = path.join(dir, 'svg');
  const output = path.join(dir, 'out');
  mkdirSync(input);
  writeFileSync(path.join(input, 'ct-teacup.svg'), SVG(400, 300));
  writeFileSync(path.join(input, 'ct-teacup-front.svg'), SVG(400, 300));
  const result = run('scripts/rasterizeMashupArt.cjs', ['--in', input, '--out', output, '--size', '768']);
  assert.equal(result.status, 0, result.stderr);
  const back = await sharp(path.join(output, 'ct-teacup.png')).metadata();
  const front = await sharp(path.join(output, 'ct-teacup-front.png')).metadata();
  assert.equal(back.hasAlpha, true);
  assert.equal(Math.max(back.width, back.height), 768);
  assert.deepEqual([front.width, front.height], [back.width, back.height]);
});

test('importer accepts an SIL OFL 1.1 download and still refuses CC BY-SA', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pof-import-ofl-'));
  const spec = path.join(dir, 'spec.json');
  writeFileSync(spec, JSON.stringify({
    packId: 'x',
    entries: [{
      entryId: 'sb-trex',
      downloadUrl: 'https://raw.githubusercontent.com/googlefonts/noto-emoji/main/3D/png/512/emoji_u1f996.png',
      source: { licenseType: 'ofl-1.1' },
    }],
  }));
  const ok = run('scripts/importMashupLayers.cjs', ['--spec', spec, '--out', path.join(dir, 'layers'), '--dry-run']);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /dry run OK \(1 downloads\)/);

  writeFileSync(spec, JSON.stringify({ packId: 'x', entries: [{ entryId: 'hd-thing', downloadUrl: 'https://upload.wikimedia.org/x.png', source: { licenseType: 'cc-by-sa' } }] }));
  const refused = run('scripts/importMashupLayers.cjs', ['--spec', spec, '--out', path.join(dir, 'layers'), '--dry-run']);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /licenseType "cc-by-sa" is not allowed/);
});

test('importer refuses CC BY-SA entries and makes no files on failure', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pof-import-'));
  const spec = path.join(dir, 'spec.json');
  writeFileSync(spec, JSON.stringify({ packId: 'x', entries: [{ entryId: 'hd-thing', downloadUrl: 'https://upload.wikimedia.org/x.png', source: { licenseType: 'cc-by-sa' } }] }));
  const result = run('scripts/importMashupLayers.cjs', ['--spec', spec, '--out', path.join(dir, 'layers'), '--dry-run']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /hd-thing: licenseType "cc-by-sa" is not allowed/);
  assert.equal(existsSync(path.join(dir, 'layers')), false);
});
