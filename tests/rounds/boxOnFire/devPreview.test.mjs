import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJsx, render } from '../../helpers/renderJsx.mjs';

test('main.jsx only loads the harness in dev', () => {
  const main = readFileSync('src/main.jsx', 'utf8');
  assert.match(main, /import\.meta\.env\.DEV && new URLSearchParams\(window\.location\.search\)\.get\("pofDevPreview"\) === "boxonfire"/);
  assert.match(main, /await import\("\.\/features\/rounds\/boxOnFire\/BoxOnFireDevPreview\.jsx"\)/);
});

test('harness renders every view', async () => {
  const { default: Preview } = await importJsx('src/features/rounds/boxOnFire/BoxOnFireDevPreview.jsx');
  for (const view of ['reveal-truth', 'reveal-liar', 'gallery', 'sheet', 'anchors']) {
    assert.ok(render(Preview, { view }).length > 200, view);
  }
  assert.match(render(Preview, { view: 'gallery' }), /EMPTY: made it all up/);
});
