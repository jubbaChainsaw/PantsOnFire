#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { lintManifest } = require('./lib/pictureManifestLicense.cjs');

const repoRoot = path.resolve(__dirname, '..');
const picturePacksRoot = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'picture');

function walk(dir, matches = []) {
  if (!fs.existsSync(dir)) return matches;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, matches);
      continue;
    }
    if (entry.isFile() && entry.name === 'manifest.json') {
      matches.push(fullPath);
    }
  }
  return matches;
}

function lintFile(filePath) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    return { ok: false, problems: [`invalid JSON: ${error.message}`] };
  }
  return lintManifest(manifest, { repoRoot, checkFiles: true });
}

function main() {
  const manifestFiles = walk(picturePacksRoot).sort();
  if (!manifestFiles.length) {
    console.error('[lintPictureDlcManifests] No picture manifest files found.');
    process.exit(1);
  }

  let ok = true;
  for (const filePath of manifestFiles) {
    const result = lintFile(filePath);
    if (!result.ok) {
      ok = false;
      console.error(`[lintPictureDlcManifests] ${filePath}`);
      for (const problem of result.problems) {
        console.error(`  - ${problem}`);
      }
      continue;
    }
    console.log(`[lintPictureDlcManifests] OK ${filePath}`);
  }

  if (!ok) {
    console.error('[lintPictureDlcManifests] Validation failed.');
    process.exit(1);
  }

  console.log(`[lintPictureDlcManifests] OK (${manifestFiles.length} manifests)`);
}

module.exports = { lintFile, main };

if (require.main === module) {
  main();
}
