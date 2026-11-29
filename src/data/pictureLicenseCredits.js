import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { buildRequiredPictureCredits } = require('../../scripts/lib/pictureManifestLicense.cjs');

export { buildRequiredPictureCredits };

export function buildSettingsCreditItems(manifests, extraItems = []) {
  const required = buildRequiredPictureCredits(manifests);
  const seen = new Set(required.map((item) => `${item.name}|${item.url}`));
  const extras = [];
  for (const item of extraItems) {
    const key = `${item.name}|${item.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    extras.push(item);
  }
  return [...required, ...extras];
}