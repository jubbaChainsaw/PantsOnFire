#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { lintMashupManifest, findMashupManifestFiles } = require('./lib/mashupLayerManifestLicense.cjs');

function parseArgs(argv) {
  const args = { repoRoot: path.resolve(__dirname, '..') };
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo-root' || arg.startsWith('--repo-root=')) {
      const value = arg.startsWith('--repo-root=') ? arg.slice('--repo-root='.length) : argv[i + 1];
      if (!value || value.startsWith('--')) {
        console.error('[lintMashupLayerManifests] --repo-root requires a path');
        process.exit(1);
      }
      if (!arg.startsWith('--repo-root=')) i += 1;
      args.repoRoot = path.resolve(value);
      continue;
    }
    console.error(`[lintMashupLayerManifests] Unknown argument: ${arg}`);
    process.exit(1);
  }
  return args;
}

async function lintFile(filePath, repoRoot) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    return { ok: false, problems: [`invalid JSON: ${error.message}`], dimsByEntryId: {} };
  }
  return lintMashupManifest(manifest, { repoRoot, checkFiles: true });
}

async function main(argv = process.argv) {
  const { repoRoot } = parseArgs(argv);
  const manifestFiles = findMashupManifestFiles(repoRoot);
  let ok = true;
  for (const filePath of manifestFiles) {
    const result = await lintFile(filePath, repoRoot);
    if (!result.ok) {
      ok = false;
      console.error(`[lintMashupLayerManifests] ${filePath}`);
      for (const problem of result.problems) console.error(`  - ${problem}`);
      continue;
    }
    console.log(`[lintMashupLayerManifests] OK ${filePath}`);
  }

  if (!ok) {
    console.error('[lintMashupLayerManifests] Validation failed.');
    process.exit(1);
  }

  console.log(`[lintMashupLayerManifests] OK (${manifestFiles.length} manifests)`);
}

module.exports = { main, lintFile, parseArgs };

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
