export function buildRequiredPictureCredits(manifests) {
  const credits = [];
  const seen = new Set();

  for (const manifest of manifests || []) {
    if (manifest?.enabled === false) continue;

    for (const entry of manifest.entries || []) {
      for (const key of ['sourceMain', 'sourceImposter', 'source']) {
        const source = entry?.[key];
        if (!source || source.attributionRequired !== true) continue;
        if (!source.attributionText || !String(source.attributionText).trim()) continue;

        const name = String(source.attributionText).trim();
        const url = source.sourcePageUrl || source.licenseUrl || '';
        const dedupeKey = `${name}|${url}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        credits.push({
          name,
          blurb: `${manifest.label} • ${source.license}`,
          url,
        });
      }
    }
  }

  return credits;
}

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