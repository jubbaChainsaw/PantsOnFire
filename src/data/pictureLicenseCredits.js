const NOTO_OFL_NOTICE = 'Noto Emoji 3D by Google LLC. Copyright 2013 Google LLC. Licensed under the SIL Open Font License, Version 1.1.';

function creditFields(source) {
  if (source.licenseType === 'ofl-1.1') {
    return {
      name: NOTO_OFL_NOTICE,
      license: 'SIL Open Font License 1.1',
      url: source.sourcePageUrl || 'https://github.com/googlefonts/noto-emoji',
    };
  }
  return {
    name: String(source.attributionText).trim(),
    license: source.license,
    url: source.sourcePageUrl || source.licenseUrl || '',
  };
}

export function buildRequiredPictureCredits(manifests) {
  const credits = [];
  const seen = new Set();

  for (const manifest of manifests || []) {
    if (manifest?.enabled === false) continue;

    for (const entry of manifest.entries || []) {
      for (const key of ['sourceMain', 'sourceImposter', 'source']) {
        const source = entry?.[key];
        if (!source || source.attributionRequired !== true) continue;
        if (source.licenseType !== 'ofl-1.1' && (!source.attributionText || !String(source.attributionText).trim())) continue;

        const fields = creditFields(source);
        const dedupeKey = `${fields.name}|${fields.url}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        credits.push({
          name: fields.name,
          blurb: `${manifest.label} • ${fields.license}`,
          url: fields.url,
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