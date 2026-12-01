#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ALLOWED = ['cc0', 'public-domain', 'cc-by', 'pexels', 'pixabay', 'unsplash', 'nasa', 'smithsonian-cc0', 'ofl-1.1'];
const USER_AGENT = 'PantsOnFireLayerImporter/1.0 (contact: repo owner)';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

async function main() {
  const spec = JSON.parse(fs.readFileSync(path.resolve(arg('--spec', '')), 'utf8'));
  const output = path.resolve(arg('--out', ''));
  const external = (spec.entries || []).filter((entry) => entry?.source?.licenseType !== 'pof-original');
  const problems = [];
  for (const entry of external) {
    if (!ALLOWED.includes(entry.source?.licenseType)) problems.push(`${entry.entryId}: licenseType "${entry.source?.licenseType}" is not allowed for mashup layers`);
    if (!/^https:\/\//.test(String(entry.downloadUrl || ''))) problems.push(`${entry.entryId}: downloadUrl must be https`);
  }
  if (problems.length) {
    problems.forEach((problem) => console.error(`[importMashupLayers] ${problem}`));
    process.exit(1);
  }
  if (process.argv.includes('--dry-run')) {
    console.log(`[importMashupLayers] dry run OK (${external.length} downloads)`);
    return;
  }
  fs.mkdirSync(output, { recursive: true });
  const attribution = [];
  for (const entry of external) {
    const ext = path.extname(new URL(entry.downloadUrl).pathname).toLowerCase() || '.png';
    const file = path.join(output, `${entry.entryId}.raw${ext}`);
    if (!fs.existsSync(file)) {
      const response = await fetch(entry.downloadUrl, { headers: { 'User-Agent': USER_AGENT } });
      if (response.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 15000));
        const retry = await fetch(entry.downloadUrl, { headers: { 'User-Agent': USER_AGENT } });
        if (!retry.ok) throw new Error(`${entry.entryId}: HTTP ${retry.status}`);
        fs.writeFileSync(file, Buffer.from(await retry.arrayBuffer()));
      } else if (!response.ok) {
        throw new Error(`${entry.entryId}: HTTP ${response.status}`);
      } else {
        fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    attribution.push({ entryId: entry.entryId, downloadUrl: entry.downloadUrl, source: entry.source, downloadedAt: new Date().toISOString() });
    console.log(`[importMashupLayers] ${entry.entryId} -> ${path.basename(file)}`);
  }
  fs.writeFileSync(path.join(path.dirname(output), 'import-attribution.json'), `${JSON.stringify(attribution, null, 2)}\n`);
}

main().catch((error) => {
  console.error(`[importMashupLayers] ${error.message}`);
  process.exit(1);
});
