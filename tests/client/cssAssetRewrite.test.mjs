import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { rewriteCssRootAbsoluteAssetUrls } from '../../scripts/trimMobileBundledDist.mjs';

test('bundled CSS under _app rewrites font urls to ../assets', () => {
  const dist = mkdtempSync(path.join(tmpdir(), 'pof-css-'));
  mkdirSync(path.join(dist, '_app'), { recursive: true });
  mkdirSync(path.join(dist, 'assets'), { recursive: true });
  writeFileSync(path.join(dist, '_app', 'app.css'), 'body{font-family:x;src:url(/assets/fonts/pants-on-fire/PantsOnFireNarrow-Regular.woff2)}');
  writeFileSync(path.join(dist, 'assets', 'extra.css'), 'body{src:url("/assets/fonts/chewy/Chewy-Regular.woff2")}');
  rewriteCssRootAbsoluteAssetUrls(dist);
  assert.match(readFileSync(path.join(dist, '_app', 'app.css'), 'utf8'), /url\(\.\.\/assets\/fonts\/pants-on-fire\//);
  assert.match(readFileSync(path.join(dist, 'assets', 'extra.css'), 'utf8'), /url\("\.\/fonts\/chewy\//);
});
