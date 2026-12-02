const fs = require('fs');
const path = require('path');

const ALLOWED_LICENSE_TYPES = Object.freeze([
  'cc0',
  'public-domain',
  'cc-by',
  'cc-by-sa',
  'unsplash',
  'pexels',
  'pixabay',
  'nasa',
  'smithsonian-cc0',
]);
const ATTRIBUTION_REQUIRED_TYPES = Object.freeze(['cc-by', 'cc-by-sa', 'nasa']);
const BLOCKED_SUBJECT_RIGHTS = Object.freeze(['living-person', 'estate-controlled', 'editorial']);
const ALLOWED_SUBJECT_RIGHTS = Object.freeze(['none', 'public-domain-person', 'architecture-public']);
const ALLOWED_PROVIDERS = Object.freeze(['pixabay', 'pexels', 'unsplash', 'wikimedia', 'nasa', 'smithsonian', 'nps', 'loc']);
const ALLOWED_IMAGE_EXTENSIONS = Object.freeze(['.jpg', '.jpeg', '.png', '.webp']);
// Packs made entirely of POF-original art (no third-party photos). Only these
// pack ids skip the sourceMain/sourceImposter licence check; every other check
// (denylist, media files, sizes) still applies. Do not add a pack here without
// confirming its art is original.
const POF_ORIGINAL_PACK_IDS = Object.freeze(['picture-pairs-v1']);
const MIN_IMAGE_BYTES = 8 * 1024;
const MAX_IMAGE_BYTES = 800 * 1024;

const RIGHTS_DENYLIST = Object.freeze([
  { id: 'rihanna', pattern: /\brihanna\b/i, reason: 'living-celebrity' },
  {
    id: 'cristiano-ronaldo',
    pattern: /\bcristiano\s+ronaldo\b|\bronaldo bronze\b|\bronaldo statue\b/i,
    reason: 'living-celebrity',
  },
  { id: 'einstein', pattern: /\balbert einstein\b|\beinstein\b/i, reason: 'estate-controlled' },
  { id: 'taylor-swift', pattern: /\btaylor swift\b/i, reason: 'living-celebrity' },
  { id: 'editorial', pattern: /\beditorial use only\b|\beditorial-only\b/i, reason: 'editorial' },
  { id: 'hollywood-sign', pattern: /\bhollywood sign\b/i, reason: 'trademark' },
  { id: 'atomium', pattern: /\batomium\b/i, reason: 'landmark-permission' },
  {
    id: 'eiffel-night',
    pattern: /\beiffel tower\b.*\b(night|illuminat|twinkling lights)\b|\b(night|illuminat).*\beiffel tower\b/i,
    reason: 'landmark-permission',
  },
]);

function isHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function collectDenylistProblems(text, label) {
  if (text === undefined || text === null) return [];
  const haystack = String(text);
  const problems = [];
  for (const rule of RIGHTS_DENYLIST) {
    if (rule.pattern.test(haystack)) {
      problems.push(`${label}: denylist match (${rule.id}): ${rule.reason}`);
    }
  }
  return problems;
}

function collectSourceProblems(source, label, extra = {}) {
  const problems = [];
  const prefix = label || 'source';

  if (!source || typeof source !== 'object') {
    problems.push(`${prefix}: source is missing or not an object`);
    return problems;
  }

  if (!source.provider || !ALLOWED_PROVIDERS.includes(source.provider)) {
    problems.push(`${prefix}: invalid or missing provider "${source.provider ?? ''}"`);
  }
  if (!source.providerId || !String(source.providerId).trim()) {
    problems.push(`${prefix}: missing providerId`);
  }
  if (!source.contributor || !String(source.contributor).trim()) {
    problems.push(`${prefix}: missing contributor`);
  }
  if (!isHttpUrl(source.sourcePageUrl)) {
    problems.push(`${prefix}: sourcePageUrl must be a valid http(s) URL`);
  }
  if (!isHttpUrl(source.licenseUrl)) {
    problems.push(`${prefix}: licenseUrl must be a valid http(s) URL`);
  }
  if (!source.license || !String(source.license).trim()) {
    problems.push(`${prefix}: missing license`);
  }
  if (!source.licenseType) {
    problems.push(`${prefix}: missing licenseType`);
  } else if (!ALLOWED_LICENSE_TYPES.includes(source.licenseType)) {
    problems.push(`${prefix}: disallowed licenseType "${source.licenseType}"`);
  }

  if (!source.subjectRights) {
    problems.push(`${prefix}: missing subjectRights`);
  } else if (BLOCKED_SUBJECT_RIGHTS.includes(source.subjectRights)) {
    problems.push(`${prefix}: blocked subjectRights "${source.subjectRights}"`);
  } else if (!ALLOWED_SUBJECT_RIGHTS.includes(source.subjectRights)) {
    problems.push(`${prefix}: invalid subjectRights "${source.subjectRights}"`);
  }

  if (source.licenseType && ATTRIBUTION_REQUIRED_TYPES.includes(source.licenseType)) {
    if (source.attributionRequired !== true) {
      problems.push(`${prefix}: attributionRequired must be true for licenseType "${source.licenseType}"`);
    }
    if (!source.attributionText || !String(source.attributionText).trim()) {
      problems.push(`${prefix}: missing attributionText`);
    }
  }

  const denylistCandidates = [
    ['contributor', source.contributor],
    ['attributionText', source.attributionText],
    ['rightsNotes', source.rightsNotes],
    ['license', source.license],
    ['sourcePageUrl', source.sourcePageUrl],
    ['main', extra.main],
    ['imposter', extra.imposter],
    ['hint', extra.hint],
    ['mainMediaFile', extra.mainMediaFile],
    ['imposterMediaFile', extra.imposterMediaFile],
  ];
  for (const [field, value] of denylistCandidates) {
    problems.push(...collectDenylistProblems(value, `${prefix}.${field}`));
  }

  return problems;
}

function resolveMediaPath(repoRoot, basePath, fileName) {
  const normalized = String(basePath || '').replace(/^\/+/, '');
  return path.join(repoRoot, 'public', normalized, fileName);
}

function collectFileProblems(repoRoot, basePath, fileName, label) {
  const problems = [];
  const extension = path.extname(fileName).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.includes(extension)) {
    problems.push(`${label}: disallowed image extension "${extension}" for ${fileName}`);
  }

  const mediaPath = resolveMediaPath(repoRoot, basePath, fileName);
  if (!fs.existsSync(mediaPath)) {
    problems.push(`${label}: media file missing on disk: ${fileName}`);
    return problems;
  }

  const { size } = fs.statSync(mediaPath);
  if (size < MIN_IMAGE_BYTES) {
    problems.push(`${label}: file ${fileName} below minimum byte size (${size} < ${MIN_IMAGE_BYTES})`);
  }
  if (size > MAX_IMAGE_BYTES) {
    problems.push(`${label}: file ${fileName} exceeds maximum byte size (${size} > ${MAX_IMAGE_BYTES})`);
  }
  return problems;
}

function collectEntryProblems(entry, index, options = {}) {
  const problems = [];
  const prefix = `entries[${index}]`;

  if (!entry || typeof entry !== 'object') {
    problems.push(`${prefix}: entry must be an object`);
    return problems;
  }

  if (!entry.entryId) problems.push(`${prefix}: missing entryId`);
  if (!entry.main) problems.push(`${prefix}: missing main`);
  if (!entry.imposter) problems.push(`${prefix}: missing imposter`);
  if (!entry.mainMediaFile) problems.push(`${prefix}: missing mainMediaFile`);
  if (!entry.imposterMediaFile) problems.push(`${prefix}: missing imposterMediaFile`);

  const extra = {
    main: entry.main,
    imposter: entry.imposter,
    hint: entry.hint,
    mainMediaFile: entry.mainMediaFile,
    imposterMediaFile: entry.imposterMediaFile,
  };

  if (!options.pofOriginal) {
    if (!entry.sourceMain) {
      problems.push(`${prefix}: missing sourceMain`);
    } else {
      problems.push(...collectSourceProblems(entry.sourceMain, `${prefix}.sourceMain`, extra));
    }

    if (!entry.sourceImposter) {
      problems.push(`${prefix}: missing sourceImposter`);
    } else {
      problems.push(...collectSourceProblems(entry.sourceImposter, `${prefix}.sourceImposter`, extra));
    }
  }

  for (const field of ['main', 'imposter', 'hint']) {
    problems.push(...collectDenylistProblems(entry[field], `${prefix}.${field}`));
  }
  for (const field of ['mainMediaFile', 'imposterMediaFile']) {
    problems.push(...collectDenylistProblems(entry[field], `${prefix}.${field}`));
  }

  if (options.checkFiles && options.repoRoot) {
    const basePath = options.basePath || options.manifestBasePath;
    if (entry.mainMediaFile) {
      problems.push(...collectFileProblems(options.repoRoot, basePath, entry.mainMediaFile, `${prefix}.mainMediaFile`));
    }
    if (entry.imposterMediaFile) {
      problems.push(
        ...collectFileProblems(options.repoRoot, basePath, entry.imposterMediaFile, `${prefix}.imposterMediaFile`)
      );
    }
  }

  return problems;
}

function lintManifest(manifest, options = {}) {
  const problems = [];

  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, problems: ['manifest is not an object'] };
  }

  if (!manifest.id) problems.push('missing id');
  if (!manifest.label) problems.push('missing label');
  if (!manifest.category) problems.push('missing category');
  if (manifest.category && manifest.category !== 'picture') {
    problems.push(`unsupported category "${manifest.category}"`);
  }
  if (!manifest.basePath) problems.push('missing basePath');

  if (!Array.isArray(manifest.entries) || manifest.entries.length === 0) {
    problems.push('entries must be a non-empty array');
  } else {
    const entryIds = new Set();
    manifest.entries.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') {
        problems.push(`entries[${index}] must be an object`);
        return;
      }
      if (!entry.entryId) {
        problems.push(`entries[${index}] missing entryId`);
      } else if (entryIds.has(entry.entryId)) {
        problems.push(`duplicate entryId "${entry.entryId}"`);
      } else {
        entryIds.add(entry.entryId);
      }
      problems.push(
        ...collectEntryProblems(entry, index, {
          ...options,
          pofOriginal: POF_ORIGINAL_PACK_IDS.includes(manifest.id),
          manifestBasePath: manifest.basePath,
          basePath: options.basePath || manifest.basePath,
        })
      );
    });
  }

  return { ok: problems.length === 0, problems };
}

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

function buildRequiredPictureCredits(manifests) {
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

module.exports = {
  ALLOWED_LICENSE_TYPES,
  ATTRIBUTION_REQUIRED_TYPES,
  BLOCKED_SUBJECT_RIGHTS,
  ALLOWED_SUBJECT_RIGHTS,
  ALLOWED_PROVIDERS,
  ALLOWED_IMAGE_EXTENSIONS,
  MIN_IMAGE_BYTES,
  MAX_IMAGE_BYTES,
  RIGHTS_DENYLIST,
  POF_ORIGINAL_PACK_IDS,
  collectSourceProblems,
  collectEntryProblems,
  lintManifest,
  buildRequiredPictureCredits,
};