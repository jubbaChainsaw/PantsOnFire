const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const {
  RIGHTS_DENYLIST,
  collectSourceProblems,
  MIN_IMAGE_BYTES,
  MAX_IMAGE_BYTES,
} = require('./pictureManifestLicense.cjs');

const MASHUP_CATEGORY = 'mashup-layers';
const SCALE_CLASSES = Object.freeze(['tiny', 'small', 'medium', 'large']);
const SLOT_ID_PREFIX = Object.freeze({
  background: 'bg-',
  container: 'ct-',
  subject: 'sb-',
  headwear: 'hw-',
  held: 'hd-',
});
const BACKGROUND_EXTENSIONS = Object.freeze(['.jpg', '.jpeg', '.webp']);
const CUTOUT_EXTENSIONS = Object.freeze(['.png', '.webp']);
const SCENE_PREFIXES = Object.freeze([
  'on ',
  'in ',
  'at ',
  'under ',
  'inside ',
  'over ',
  'above ',
  'below ',
  'beside ',
  'near ',
  'by ',
  'across ',
  'around ',
  'outside ',
  'next to ',
]);
const ARTICLES = Object.freeze(['a', 'an', 'the']);
const CUTOUT_MIN_BYTES = 2 * 1024;
const CUTOUT_MAX_BYTES = 400 * 1024;
const BACKGROUND_MIN_WIDTH = 1024;
const CUTOUT_MIN_LONG_SIDE = 512;
const POF_CONTRIBUTOR = 'Pants on Fire';
const OFL_CONTRIBUTOR = 'Google LLC';
const OFL_PROVIDER = 'noto-emoji';

function denylistProblems(text, label) {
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

function isUnit(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function stringListProblems(value, label) {
  if (!Array.isArray(value)) return [`${label} must be an array`];
  const problems = [];
  value.forEach((item, index) => {
    if (!isNonEmptyString(item)) {
      problems.push(`${label}[${index}] must be a non-empty string`);
    } else {
      problems.push(...denylistProblems(item, `${label}[${index}]`));
    }
  });
  return problems;
}

function pointProblems(point, label) {
  if (!point || typeof point !== 'object' || Array.isArray(point)) {
    return [`${label} must be a point`];
  }
  if (!isUnit(point.x) || !isUnit(point.y)) return [`${label} must be a point`];
  if (point.w !== undefined && !isUnit(point.w)) return [`${label} must be a point`];
  if (point.rot !== undefined && (typeof point.rot !== 'number' || !Number.isFinite(point.rot))) {
    return [`${label} must be a point`];
  }
  return [];
}

function fractionProblems(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1) {
    return [`${label} must be a number in (0, 1]`];
  }
  return [];
}

function relativeFileProblems(fileName, label) {
  if (!isNonEmptyString(fileName)) return [`${label}: missing file`];
  const normalized = String(fileName).replace(/\\/g, '/');
  if (path.posix.isAbsolute(normalized) || normalized.split('/').includes('..')) {
    return [`${label}: file path must stay inside the pack`];
  }
  return denylistProblems(fileName, label);
}

function extensionProblems(fileName, allowed, label) {
  const extension = path.extname(String(fileName || '')).toLowerCase();
  if (!allowed.includes(extension)) {
    return [`${label}: disallowed image extension "${extension || '(none)'}"`];
  }
  return [];
}

function holdsProblems(holds, label) {
  if (!Array.isArray(holds) || holds.length === 0) {
    return [`${label}: holds must be a non-empty subset of ${SCALE_CLASSES.join(', ')}`];
  }
  const seen = new Set();
  for (const item of holds) {
    if (!SCALE_CLASSES.includes(item) || seen.has(item)) {
      return [`${label}: holds must be a non-empty subset of ${SCALE_CLASSES.join(', ')}`];
    }
    seen.add(item);
  }
  return [];
}

function scenePhraseProblems(scenePhrase, label) {
  if (!isNonEmptyString(scenePhrase)) return [`${label}: missing scenePhrase`];
  const text = String(scenePhrase);
  const allowed = SCENE_PREFIXES.some((prefix) => text.toLowerCase().startsWith(prefix));
  if (!allowed) {
    const shown = ['on ', 'in ', 'at ', 'under ', 'inside '].map((prefix) => JSON.stringify(prefix)).join(', ');
    return [`${label}: scenePhrase must start with ${shown}`];
  }
  return denylistProblems(scenePhrase, `${label}.scenePhrase`);
}

function collectPofOriginalProblems(source, label) {
  const problems = [];
  if (source.provider !== 'pof-original') {
    problems.push(`${label}: licenseType "pof-original" requires provider "pof-original"`);
  }
  if (source.licenseType !== 'pof-original') {
    problems.push(`${label}: pof-original sources must use licenseType "pof-original"`);
  }
  if (!isNonEmptyString(source.providerId)) problems.push(`${label}: missing providerId`);
  if (source.contributor !== POF_CONTRIBUTOR) {
    problems.push(`${label}: pof-original contributor must be "Pants on Fire"`);
  }
  if (!isNonEmptyString(source.license)) problems.push(`${label}: missing license`);
  if (source.attributionRequired !== false) {
    problems.push(`${label}: pof-original sources must set attributionRequired to false`);
  }
  for (const field of ['contributor', 'attributionText', 'rightsNotes', 'license', 'providerId']) {
    problems.push(...denylistProblems(source[field], `${label}.${field}`));
  }
  return problems;
}

function collectOflProblems(source, label) {
  const problems = [];
  if (source.licenseType !== 'ofl-1.1') {
    problems.push(`${label}: noto-emoji sources must use licenseType "ofl-1.1"`);
  }
  if (source.provider !== OFL_PROVIDER) {
    problems.push(`${label}: licenseType "ofl-1.1" requires provider "noto-emoji"`);
  }
  if (!isNonEmptyString(source.providerId)) problems.push(`${label}: missing providerId`);
  if (source.contributor !== OFL_CONTRIBUTOR) {
    problems.push(`${label}: ofl-1.1 contributor must be "Google LLC"`);
  }
  if (!isNonEmptyString(source.license)) problems.push(`${label}: missing license`);
  if (!isNonEmptyString(source.licenseUrl)) problems.push(`${label}: missing licenseUrl`);
  if (!isNonEmptyString(source.sourcePageUrl)) problems.push(`${label}: missing sourcePageUrl`);
  if (source.attributionRequired !== true) {
    problems.push(`${label}: ofl-1.1 sources must set attributionRequired to true`);
  }
  for (const field of ['contributor', 'attributionText', 'rightsNotes', 'license', 'providerId']) {
    problems.push(...denylistProblems(source[field], `${label}.${field}`));
  }
  return problems;
}

function collectMashupSourceProblems(source, label) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return [`${label}: source is missing or not an object`];
  }

  const problems = [];
  if (source.provider === 'pof-original' || source.licenseType === 'pof-original') {
    problems.push(...collectPofOriginalProblems(source, label));
  } else if (source.licenseType === 'ofl-1.1' || source.provider === OFL_PROVIDER) {
    problems.push(...collectOflProblems(source, label));
  } else {
    problems.push(...collectSourceProblems(source, label));
    if (source.licenseType === 'cc-by-sa') {
      problems.push(`${label}: licenseType "cc-by-sa" is not allowed for mashup layers`);
    }
  }

  if (source.subjectRights !== 'none') {
    problems.push(`${label}: subjectRights must be "none" for mashup layers`);
  }
  return problems;
}

function collectSlotProblems(entry, prefix) {
  const problems = [];
  const slot = entry.slot;

  if (slot === 'background') {
    problems.push(...scenePhraseProblems(entry.scenePhrase, prefix));
    problems.push(...extensionProblems(entry.file, BACKGROUND_EXTENSIONS, `${prefix}.file`));
    return problems;
  }

  if (!SLOT_ID_PREFIX[slot]) return problems;

  if (!isNonEmptyString(entry.noun)) problems.push(`${prefix}: missing noun`);
  else problems.push(...denylistProblems(entry.noun, `${prefix}.noun`));

  if (!ARTICLES.includes(String(entry.article || '').toLowerCase())) {
    problems.push(`${prefix}: article must be "a", "an", or "the"`);
  } else {
    problems.push(...denylistProblems(entry.article, `${prefix}.article`));
  }

  problems.push(...extensionProblems(entry.file, CUTOUT_EXTENSIONS, `${prefix}.file`));

  if (slot === 'container') {
    if (!isNonEmptyString(entry.relation)) problems.push(`${prefix}: missing relation`);
    else problems.push(...denylistProblems(entry.relation, `${prefix}.relation`));
    problems.push(...holdsProblems(entry.holds, prefix));
    problems.push(...pointProblems(entry.seat, `${prefix}.seat`));
    if (entry.widthFrac !== undefined) {
      problems.push(...fractionProblems(entry.widthFrac, `${prefix}.widthFrac`));
    }
    if (entry.frontFile) {
      problems.push(...relativeFileProblems(entry.frontFile, `${prefix}.frontFile`));
      problems.push(...extensionProblems(entry.frontFile, CUTOUT_EXTENSIONS, `${prefix}.frontFile`));
    }
  }

  if (slot === 'subject') {
    const scale = entry.sizeClass || entry.scaleClass;
    if (!SCALE_CLASSES.includes(scale)) {
      problems.push(`${prefix}: sizeClass must be one of ${SCALE_CLASSES.join(', ')}`);
    }
    if (typeof entry.tintable !== 'boolean') problems.push(`${prefix}: tintable must be a boolean`);
    problems.push(...pointProblems(entry.anchors?.head, `${prefix}.anchors.head`));
    problems.push(...pointProblems(entry.anchors?.hold, `${prefix}.anchors.hold`));
    problems.push(...pointProblems(entry.anchors?.base, `${prefix}.anchors.base`));
    if (entry.heightFrac !== undefined) {
      problems.push(...fractionProblems(entry.heightFrac, `${prefix}.heightFrac`));
    }
  }

  if (slot === 'headwear' || slot === 'held') {
    problems.push(...pointProblems(entry.grip, `${prefix}.grip`));
    problems.push(...fractionProblems(entry.scale, `${prefix}.scale`));
  }

  if (entry.frontFile && slot !== 'container') {
    problems.push(`${prefix}: frontFile is only allowed on container layers`);
  }

  return problems;
}

function collectEntryProblems(entry, index) {
  const prefix = `entries[${index}]`;
  const problems = [];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    problems.push(`${prefix}: entry must be an object`);
    return problems;
  }

  if (!isNonEmptyString(entry.entryId)) {
    problems.push(`${prefix}: missing entryId`);
  } else if (SLOT_ID_PREFIX[entry.slot] && !String(entry.entryId).startsWith(SLOT_ID_PREFIX[entry.slot])) {
    problems.push(`${prefix}: entryId must start with "${SLOT_ID_PREFIX[entry.slot]}"`);
  }

  if (!SLOT_ID_PREFIX[entry.slot]) {
    problems.push(`${prefix}: invalid slot "${entry.slot ?? ''}"`);
  }

  problems.push(...relativeFileProblems(entry.file, `${prefix}.file`));
  if (!Number.isInteger(entry.normality) || entry.normality < 0 || entry.normality > 3) {
    problems.push(`${prefix}: normality must be an integer 0-3`);
  }
  problems.push(...stringListProblems(entry.tags, `${prefix}.tags`));
  problems.push(...stringListProblems(entry.incompatibleTags, `${prefix}.incompatibleTags`));
  if (!Number.isInteger(entry.width) || entry.width <= 0) problems.push(`${prefix}: width must be a positive integer`);
  if (!Number.isInteger(entry.height) || entry.height <= 0) problems.push(`${prefix}: height must be a positive integer`);
  problems.push(...collectMashupSourceProblems(entry.source, `${prefix}.source`));
  problems.push(...collectSlotProblems(entry, prefix));
  return problems;
}

function resolveMediaPath(repoRoot, basePath, fileName) {
  const normalized = String(basePath || '').replace(/^\/+/, '');
  return path.join(repoRoot, 'public', normalized, fileName);
}

async function readImageInfo(filePath) {
  const { size } = fs.statSync(filePath);
  const meta = await sharp(filePath, { failOn: 'none' }).metadata();
  return {
    size,
    width: meta.width,
    height: meta.height,
    hasAlpha: meta.hasAlpha === true,
  };
}

async function inspectFile(repoRoot, basePath, fileName, slot, label) {
  const problems = [];
  const allowed = slot === 'background' ? BACKGROUND_EXTENSIONS : CUTOUT_EXTENSIONS;
  problems.push(...extensionProblems(fileName, allowed, label));
  const mediaPath = resolveMediaPath(repoRoot, basePath, fileName);
  if (!fs.existsSync(mediaPath)) {
    problems.push(`${label}: file missing on disk: ${fileName}`);
    return { problems, info: null };
  }
  let info;
  try {
    info = await readImageInfo(mediaPath);
  } catch (error) {
    problems.push(`${label}: unreadable image ${fileName}: ${error.message}`);
    return { problems, info: null };
  }

  const minBytes = slot === 'background' ? MIN_IMAGE_BYTES : CUTOUT_MIN_BYTES;
  const maxBytes = slot === 'background' ? MAX_IMAGE_BYTES : CUTOUT_MAX_BYTES;
  if (info.size < minBytes) {
    problems.push(`${label}: file ${fileName} below minimum byte size (${info.size} < ${minBytes})`);
  }
  if (info.size > maxBytes) {
    problems.push(`${label}: file ${fileName} exceeds maximum byte size (${info.size} > ${maxBytes})`);
  }
  if (slot === 'background') {
    if (!Number.isInteger(info.width) || info.width < BACKGROUND_MIN_WIDTH) {
      problems.push(`${label}: background width below 1024 (${info.width ?? 0})`);
    }
  } else {
    if (!info.hasAlpha) problems.push(`${label}: cut-out has no alpha channel`);
    const longSide = Math.max(info.width || 0, info.height || 0);
    if (longSide < CUTOUT_MIN_LONG_SIDE) {
      problems.push(`${label}: long side below 512 (${longSide})`);
    }
  }
  return { problems, info };
}

async function collectFileProblems(entry, index, options) {
  const prefix = `entries[${index}]`;
  const problems = [];
  let dims = null;
  if (!entry || typeof entry !== 'object' || !isNonEmptyString(entry.file)) {
    return { problems, dims };
  }

  const main = await inspectFile(
    options.repoRoot,
    options.basePath,
    entry.file,
    entry.slot,
    `${prefix}.file`,
  );
  problems.push(...main.problems);
  if (main.info && Number.isInteger(main.info.width) && Number.isInteger(main.info.height)) {
    dims = { width: main.info.width, height: main.info.height };
  }

  if (isNonEmptyString(entry.frontFile)) {
    const front = await inspectFile(
      options.repoRoot,
      options.basePath,
      entry.frontFile,
      'container',
      `${prefix}.frontFile`,
    );
    problems.push(...front.problems);
    if (
      main.info
      && front.info
      && (main.info.width !== front.info.width || main.info.height !== front.info.height)
    ) {
      problems.push(
        `${prefix}.frontFile: front layer size mismatch (${front.info.width}x${front.info.height} vs ${main.info.width}x${main.info.height})`,
      );
    }
  }

  return { problems, dims };
}

async function lintMashupManifest(manifest, options = {}) {
  const problems = [];
  const dimsByEntryId = {};

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ok: false, problems: ['manifest is not an object'], dimsByEntryId };
  }

  if (!isNonEmptyString(manifest.id)) problems.push('missing id');
  if (!isNonEmptyString(manifest.label)) problems.push('missing label');
  if (!manifest.category) problems.push('missing category');
  else if (manifest.category !== MASHUP_CATEGORY) {
    problems.push(`unsupported category "${manifest.category}"`);
  }
  if (!isNonEmptyString(manifest.basePath)) problems.push('missing basePath');
  else if (!String(manifest.basePath).startsWith('/assets/graphic-packs/mashup/')) {
    problems.push('basePath must start with "/assets/graphic-packs/mashup/"');
  }
  if (manifest.enabled !== undefined && typeof manifest.enabled !== 'boolean') {
    problems.push('enabled must be a boolean');
  }

  if (!Array.isArray(manifest.entries) || manifest.entries.length === 0) {
    problems.push('entries must be a non-empty array');
    return { ok: false, problems, dimsByEntryId };
  }

  const entryIds = new Set();
  for (let index = 0; index < manifest.entries.length; index += 1) {
    const entry = manifest.entries[index];
    if (entry && typeof entry === 'object' && isNonEmptyString(entry.entryId)) {
      if (entryIds.has(entry.entryId)) problems.push(`duplicate entryId "${entry.entryId}"`);
      else entryIds.add(entry.entryId);
    }
    problems.push(...collectEntryProblems(entry, index));
    if (options.checkFiles && options.repoRoot) {
      const fileResult = await collectFileProblems(entry, index, {
        repoRoot: options.repoRoot,
        basePath: options.basePath || manifest.basePath,
      });
      problems.push(...fileResult.problems);
      if (fileResult.dims && isNonEmptyString(entry?.entryId) && !dimsByEntryId[entry.entryId]) {
        dimsByEntryId[entry.entryId] = fileResult.dims;
      }
    }
  }

  return { ok: problems.length === 0, problems, dimsByEntryId };
}

function walk(dir, matches = []) {
  if (!fs.existsSync(dir)) return matches;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, matches);
      continue;
    }
    if (entry.isFile() && entry.name === 'manifest.json') matches.push(fullPath);
  }
  return matches;
}

function findMashupManifestFiles(repoRoot) {
  const root = path.join(path.resolve(String(repoRoot)), 'public', 'assets', 'graphic-packs', 'mashup');
  return walk(root).sort();
}

module.exports = {
  MASHUP_CATEGORY,
  SCALE_CLASSES,
  SLOT_ID_PREFIX,
  lintMashupManifest,
  findMashupManifestFiles,
};
