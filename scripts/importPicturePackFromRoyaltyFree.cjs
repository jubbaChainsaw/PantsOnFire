#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
  buildAttributionFromProvider,
  buildQueryCandidates,
  isNasaLogoCandidate,
} = require('./lib/pictureImporterAttribution.cjs');
const { collectSourceProblems, lintManifest } = require('./lib/pictureManifestLicense.cjs');

const repoRoot = path.resolve(__dirname, '..');
const picturePacksRoot = path.join(repoRoot, 'public', 'assets', 'graphic-packs', 'picture');
const localApiKeysPath = path.join(__dirname, 'royaltyFreeApiKeys.local.json');

function toSlug(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toSafeFilename(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function usage() {
  console.log('Usage: npm run dlc:import-picture-pack -- --spec <path> [options]');
  console.log('');
  console.log('Required:');
  console.log('  --spec <path>                  JSON spec describing prompt pairs to import');
  console.log('');
  console.log('Options:');
  console.log('  --provider <pexels|pixabay|wikimedia|nasa>  Source provider (default: pexels)');
  console.log('  --api-key <key>                API key (or use env vars PEXELS_API_KEY / PIXABAY_API_KEY)');
  console.log('  --fallback-provider <provider> Fallback provider when the primary returns no matches');
  console.log('  --fallback-api-key <key>       API key for fallback provider');
  console.log('  --pack-id <id>                 Override pack id from spec');
  console.log('  --label <label>                Override pack label from spec');
  console.log('  --release-channel <base|dlc>   Override release channel (default: dlc)');
  console.log('  --allow-adult                  Disable safe search where provider supports it');
  console.log('  --overwrite                    Allow overwriting an existing manifest');
  console.log('  --no-lint                      Skip lint script after import');
  console.log('  --no-sync                      Skip manifest sync script after import');
  console.log('  --dry-run                      Print intended operations without writing files');
  console.log('');
  console.log('Examples:');
  console.log('  PEXELS_API_KEY=... npm run dlc:import-picture-pack -- --spec tools/royalty-free-import-template/picture-import.spec.example.json');
  console.log('  PIXABAY_API_KEY=... npm run dlc:import-picture-pack -- --provider pixabay --spec ./my-pack-spec.json --pack-id city-pack-v1');
  console.log('  npm run dlc:import-picture-pack -- --provider wikimedia --spec ./my-pack-spec.json');
  console.log('  npm run dlc:import-picture-pack -- --provider nasa --spec ./my-pack-spec.json');
}

function parseArgs(argv) {
  const options = {
    provider: 'pexels',
    fallbackProvider: '',
    lint: true,
    sync: true,
    overwrite: false,
    dryRun: false,
    allowAdult: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--spec') {
      options.specPath = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === '--provider') {
      options.provider = String(argv[i + 1] || '').toLowerCase();
      i += 1;
      continue;
    }
    if (arg === '--api-key') {
      options.apiKey = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === '--fallback-provider') {
      options.fallbackProvider = String(argv[i + 1] || '').toLowerCase();
      i += 1;
      continue;
    }
    if (arg === '--fallback-api-key') {
      options.fallbackApiKey = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === '--pack-id') {
      options.packId = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === '--label') {
      options.label = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === '--release-channel') {
      options.releaseChannel = String(argv[i + 1] || '').toLowerCase();
      i += 1;
      continue;
    }
    if (arg === '--allow-adult') {
      options.allowAdult = true;
      continue;
    }
    if (arg === '--overwrite') {
      options.overwrite = true;
      continue;
    }
    if (arg === '--no-lint') {
      options.lint = false;
      continue;
    }
    if (arg === '--no-sync') {
      options.sync = false;
      continue;
    }
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

function readLocalApiKeys() {
  if (!fs.existsSync(localApiKeysPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(localApiKeysPath, 'utf8'));
  } catch {
    return {};
  }
}

const LOCAL_API_KEYS = readLocalApiKeys();
const SUPPORTED_SEARCH_PROVIDERS = ['pexels', 'pixabay', 'wikimedia', 'nasa'];
const KEYED_PROVIDERS = new Set(['pexels', 'pixabay']);
const IMPORT_USER_AGENT = 'PantsOnFirePictureImporter/1.0 (Flash Frame picture-pack import; https://commons.wikimedia.org/wiki/Commons:API)';

function resolveApiKey(provider, cliKey) {
  if (cliKey) return cliKey;
  if (provider === 'pexels') {
    return process.env.PEXELS_API_KEY || String(LOCAL_API_KEYS.pexelsApiKey || '').trim();
  }
  if (provider === 'pixabay') {
    return process.env.PIXABAY_API_KEY || String(LOCAL_API_KEYS.pixabayApiKey || '').trim();
  }
  return '';
}

function assertSupportedProvider(provider, label) {
  if (!SUPPORTED_SEARCH_PROVIDERS.includes(provider)) {
    throw new Error(`Unsupported ${label} "${provider}". Use "pexels", "pixabay", "wikimedia", or "nasa".`);
  }
}

function apiKeyForProvider(provider, cliKey, label, flag) {
  if (!KEYED_PROVIDERS.has(provider)) return '';
  const apiKey = resolveApiKey(provider, cliKey);
  if (!apiKey) {
    const envVar = provider === 'pexels' ? 'PEXELS_API_KEY' : 'PIXABAY_API_KEY';
    throw new Error(`Missing ${label}. Provide ${flag} or set ${envVar}.`);
  }
  return apiKey;
}

function inferManualProvider(licenseType) {
  switch (licenseType) {
    case 'pexels':
      return 'pexels';
    case 'pixabay':
      return 'pixabay';
    case 'unsplash':
      return 'unsplash';
    case 'nasa':
      return 'nasa';
    case 'smithsonian-cc0':
      return 'smithsonian';
    case 'cc0':
    case 'public-domain':
    case 'cc-by':
    case 'cc-by-sa':
      return 'wikimedia';
    default:
      throw new Error(`Unsupported manual licenseType "${licenseType || ''}". Set provider explicitly.`);
  }
}

function normalizeManualSource(source, label) {
  if (source == null || source === '') return null;
  if (typeof source !== 'object' || Array.isArray(source)) {
    throw new Error(`${label} must be an object`);
  }
  const pageUrl = String(source.pageUrl || source.sourcePageUrl || source.url || '').trim();
  const fileUrl = String(source.fileUrl || source.downloadUrl || '').trim();
  const licenseType = String(source.licenseType || '').trim();
  const contributor = String(source.contributor || source.artist || source.photographer || '').trim();
  if (!pageUrl || !fileUrl || !licenseType || !contributor) {
    throw new Error(`${label} requires a page URL, file URL, licenseType, and contributor`);
  }
  return {
    ...source,
    provider: source.provider ? String(source.provider).trim().toLowerCase() : '',
    pageUrl,
    fileUrl,
    licenseType,
    contributor,
  };
}

function readSpec(specPath) {
  const absolutePath = path.isAbsolute(specPath)
    ? specPath
    : path.join(repoRoot, specPath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Spec file not found: ${absolutePath}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  } catch (error) {
    throw new Error(`Failed to parse spec JSON: ${error.message}`);
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Spec must be an object');
  }
  if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
    throw new Error('Spec must include a non-empty "entries" array');
  }
  return { parsed, absolutePath };
}

function validateAndNormalizeSpec(spec, options) {
  const rawPackId = options.packId || spec.id || spec.packId;
  const packId = toSlug(rawPackId);
  if (!packId) {
    throw new Error('Pack id is required (via spec.id or --pack-id) and must be slug-safe');
  }

  const label = String(options.label || spec.label || `${packId} picture pack`).trim();
  const releaseChannel = options.releaseChannel || spec.releaseChannel || 'dlc';
  if (!['base', 'dlc'].includes(releaseChannel)) {
    throw new Error(`Invalid releaseChannel "${releaseChannel}". Use "base" or "dlc".`);
  }

  const enabled = typeof spec.enabled === 'boolean' ? spec.enabled : true;
  const groupId = String(spec.groupId || packId).trim();
  const groupName = String(spec.groupName || label).trim();
  const previewLabelTemplate = String(
    spec.previewLabelTemplate || `Graphic pack clue from ${label}.`
  ).trim();

  const normalizedEntries = spec.entries.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`entries[${index}] must be an object`);
    }
    const main = String(entry.main || '').trim();
    const imposter = String(entry.imposter || '').trim();
    if (!main || !imposter) {
      throw new Error(`entries[${index}] requires "main" and "imposter"`);
    }
    const entryId = toSlug(entry.entryId || `${packId}-${String(index + 1).padStart(2, '0')}`);
    if (!entryId) {
      throw new Error(`entries[${index}] has invalid entryId`);
    }
    return {
      entryId,
      groupId: String(entry.groupId || groupId).trim() || groupId,
      groupName: String(entry.groupName || groupName).trim() || groupName,
      hint: String(entry.hint || `Picture Prompt • ${groupName} ${index + 1}`).trim(),
      main,
      imposter,
      mainQuery: String(entry.mainQuery || main).trim(),
      imposterQuery: String(entry.imposterQuery || imposter).trim(),
      previewLabel: String(entry.previewLabel || previewLabelTemplate).trim(),
      adultOnly: Boolean(entry.adultOnly),
      mainSource: normalizeManualSource(entry.mainSource, `entries[${index}].mainSource`),
      imposterSource: normalizeManualSource(entry.imposterSource, `entries[${index}].imposterSource`),
    };
  });

  const seen = new Set();
  normalizedEntries.forEach((entry) => {
    if (seen.has(entry.entryId)) {
      throw new Error(`Duplicate entryId in spec: ${entry.entryId}`);
    }
    seen.add(entry.entryId);
  });

  return {
    packId,
    label,
    releaseChannel,
    enabled,
    entries: normalizedEntries,
  };
}

function detectExtension(url, contentType) {
  const contentTypeMap = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
  };
  if (contentTypeMap[contentType]) return contentTypeMap[contentType];

  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) {
      return ext === '.jpeg' ? '.jpg' : ext;
    }
  } catch {}
  return '.jpg';
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseRetryAfterMs(response) {
  const retryAfterRaw = String(response.headers.get('retry-after') || '').trim();
  if (!retryAfterRaw) return 0;
  const asNumber = Number(retryAfterRaw);
  if (Number.isFinite(asNumber) && asNumber > 0) return asNumber * 1000;
  return 0;
}

async function fetchJson(url, init, options = {}) {
  const maxAttempts = Math.max(1, Number(options.maxAttempts || 5));
  const baseDelayMs = Math.max(250, Number(options.baseDelayMs || 1500));

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await fetch(url, init);
    if (response.ok) {
      return response.json();
    }

    const message = await response.text().catch(() => '');
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === maxAttempts) {
      throw new Error(`HTTP ${response.status}: ${message || response.statusText}`);
    }

    const retryAfterMs = parseRetryAfterMs(response);
    const backoffMs = baseDelayMs * 2 ** (attempt - 1);
    const waitMs = Math.max(retryAfterMs, backoffMs);
    console.warn(
      `[importPicturePackFromRoyaltyFree] Request throttled (${response.status}). Retrying in ${Math.round(waitMs / 1000)}s (attempt ${attempt}/${maxAttempts}).`
    );
    await delay(waitMs);
  }

  throw new Error('Unreachable fetch state');
}

function attributionFromSearch(provider, raw) {
  try {
    return buildAttributionFromProvider(provider, raw);
  } catch (error) {
    if (/license/i.test(String(error?.message || error))) return null;
    throw error;
  }
}

function usableAttribution(provider, raw) {
  const attribution = attributionFromSearch(provider, raw);
  if (!attribution) return null;
  if (collectSourceProblems(attribution, provider).length > 0) return null;
  return attribution;
}

async function searchPexels(query, apiKey, usedIds) {
  const endpoint = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=25&orientation=landscape`;
  const payload = await fetchJson(endpoint, {
    headers: {
      Authorization: apiKey,
      'User-Agent': IMPORT_USER_AGENT,
      Accept: 'application/json',
    },
  });

  const candidates = Array.isArray(payload?.photos) ? payload.photos : [];
  for (const photo of candidates) {
    const sourceId = `pexels:${photo.id}`;
    if (usedIds.has(sourceId)) continue;
    const downloadUrl = photo?.src?.large2x || photo?.src?.large || photo?.src?.original;
    if (!downloadUrl) continue;
    const attribution = usableAttribution('pexels', photo);
    if (!attribution) continue;
    return {
      sourceId,
      downloadUrl,
      sourcePageUrl: attribution.sourcePageUrl,
      attribution,
    };
  }
  return null;
}

async function searchPixabay(query, apiKey, usedIds, allowAdult) {
  const endpoint = `https://pixabay.com/api/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&safesearch=${allowAdult ? 'false' : 'true'}&per_page=50`;
  const payload = await fetchJson(endpoint);
  const candidates = Array.isArray(payload?.hits) ? payload.hits : [];
  for (const hit of candidates) {
    const sourceId = `pixabay:${hit.id}`;
    if (usedIds.has(sourceId)) continue;
    const downloadUrl = hit?.largeImageURL || hit?.webformatURL || hit?.previewURL;
    if (!downloadUrl) continue;
    const attribution = usableAttribution('pixabay', hit);
    if (!attribution) continue;
    return {
      sourceId,
      downloadUrl,
      sourcePageUrl: attribution.sourcePageUrl,
      attribution,
    };
  }
  return null;
}

function jsonHeaders() {
  return {
    'User-Agent': IMPORT_USER_AGENT,
    Accept: 'application/json',
  };
}

function extMetaValue(info, key) {
  const entry = info?.extmetadata?.[key];
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  return entry.value || '';
}

function commonsPages(payload) {
  const pages = payload?.query?.pages;
  if (Array.isArray(pages)) return pages;
  if (pages && typeof pages === 'object') return Object.values(pages);
  return [];
}

function isImportableRaster(mime, url) {
  const normalized = String(mime || '').toLowerCase();
  if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(normalized)) return true;
  if (normalized) return false;
  return /\.(jpe?g|png|webp)(?:$|\?)/i.test(String(url || ''));
}

async function searchWikimedia(query, usedIds) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Credit|ImageDescription|ObjectName',
    iiurlwidth: '1280',
  });
  const endpoint = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
  const payload = await fetchJson(endpoint, { headers: jsonHeaders() });
  for (const page of commonsPages(payload)) {
    const sourceId = `wikimedia:${page.pageid || page.title || ''}`;
    if (!page.title || usedIds.has(sourceId)) continue;
    const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : null;
    if (!info) continue;
    const downloadUrl = info.thumburl || info.url;
    if (!downloadUrl || !isImportableRaster(info.mime, downloadUrl)) continue;
    const attribution = usableAttribution('wikimedia', {
      title: page.title,
      pageId: page.pageid,
      artist: extMetaValue(info, 'Artist') || extMetaValue(info, 'Credit'),
      descriptionUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title).replace(/%3A/g, ':')}`,
      licenseShortName: extMetaValue(info, 'LicenseShortName'),
      licenseUrl: extMetaValue(info, 'LicenseUrl'),
      objectName: extMetaValue(info, 'ObjectName'),
    });
    if (!attribution) continue;
    return {
      sourceId,
      downloadUrl,
      sourcePageUrl: attribution.sourcePageUrl,
      attribution,
    };
  }
  return null;
}

function nasaDownloadUrl(files, fallbackUrl) {
  const list = Array.isArray(files) ? files.filter((file) => typeof file === 'string') : [];
  const ranked = ['~medium.jpg', '~medium.jpeg', '~large.jpg', '~large.jpeg', '~orig.jpg', '~orig.jpeg', '~small.jpg', '~small.jpeg', '.png', '.webp'];
  for (const marker of ranked) {
    const match = list.find((file) => file.toLowerCase().includes(marker) && !/thumb|metadata\.json/i.test(file));
    if (match) return match;
  }
  const image = list.find((file) => /\.(jpe?g|png|webp)(?:$|\?)/i.test(file) && !/thumb|metadata\.json/i.test(file));
  return image || fallbackUrl || '';
}

async function searchNasa(query, usedIds) {
  const params = new URLSearchParams({
    q: query,
    media_type: 'image',
    page_size: '20',
  });
  const endpoint = `https://images-api.nasa.gov/search?${params.toString()}`;
  const payload = await fetchJson(endpoint, { headers: jsonHeaders() });
  const items = Array.isArray(payload?.collection?.items) ? payload.collection.items : [];
  for (const item of items) {
    const data = item?.data?.[0] || {};
    if (data.media_type && data.media_type !== 'image') continue;
    if (isNasaLogoCandidate(data)) continue;
    const nasaId = String(data.nasa_id || '').trim();
    if (!nasaId) continue;
    const sourceId = `nasa:${nasaId}`;
    if (usedIds.has(sourceId)) continue;
    const attribution = usableAttribution('nasa', data);
    if (!attribution) continue;
    let downloadUrl = '';
    if (item.href) {
      try {
        const files = await fetchJson(item.href, { headers: jsonHeaders() });
        downloadUrl = nasaDownloadUrl(files);
      } catch (error) {
        console.warn(`[importPicturePackFromRoyaltyFree] NASA asset lookup failed for ${nasaId}: ${error.message}`);
      }
    }
    if (!downloadUrl) {
      const preview = Array.isArray(item.links) ? item.links.find((link) => link?.render === 'image' && link.href) : null;
      downloadUrl = preview?.href || '';
    }
    if (!downloadUrl || /~thumb\./i.test(downloadUrl)) continue;
    return {
      sourceId,
      downloadUrl,
      sourcePageUrl: attribution.sourcePageUrl,
      attribution,
    };
  }
  return null;
}

async function findRemoteImage({ provider, apiKey, query, usedIds, allowAdult }) {
  if (provider === 'pexels') {
    return searchPexels(query, apiKey, usedIds);
  }
  if (provider === 'pixabay') {
    return searchPixabay(query, apiKey, usedIds, allowAdult);
  }
  if (provider === 'wikimedia') {
    return searchWikimedia(query, usedIds);
  }
  if (provider === 'nasa') {
    return searchNasa(query, usedIds);
  }
  throw new Error(`Unsupported provider: ${provider}`);
}

async function findRemoteImageWithFallback({
  provider,
  apiKey,
  queryCandidates,
  usedIds,
  allowAdult,
  relaxedUsedIds = new Set(),
}) {
  let lastError = null;

  for (const query of queryCandidates) {
    try {
      const remote = await findRemoteImage({
        provider,
        apiKey,
        query,
        usedIds,
        allowAdult,
      });
      if (remote) {
        return { remote, selectedQuery: query, usedRelaxedDedup: false };
      }
    } catch (error) {
      lastError = error;
    }
  }

  for (const query of queryCandidates) {
    try {
      const remote = await findRemoteImage({
        provider,
        apiKey,
        query,
        usedIds: relaxedUsedIds,
        allowAdult,
      });
      if (remote) {
        return { remote, selectedQuery: query, usedRelaxedDedup: true };
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) throw lastError;
  return null;
}

async function findRemoteImageAcrossProviders({
  providerCandidates,
  queryCandidates,
  usedIds,
  allowAdult,
  relaxedUsedIds,
}) {
  let lastError = null;
  for (const candidate of providerCandidates) {
    try {
      const result = await findRemoteImageWithFallback({
        provider: candidate.provider,
        apiKey: candidate.apiKey,
        queryCandidates,
        usedIds,
        allowAdult,
        relaxedUsedIds,
      });
      if (result) {
        return {
          ...result,
          provider: candidate.provider,
        };
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) throw lastError;
  return null;
}

async function downloadBinary(url) {
  const maxAttempts = 6;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await fetch(url, {
      headers: {
        'User-Agent': IMPORT_USER_AGENT,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*',
      },
    });
    if (response.ok) {
      const buffer = Buffer.from(await response.arrayBuffer());
      const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      return { buffer, contentType };
    }
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === maxAttempts) {
      throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
    }
    const retryAfterMs = parseRetryAfterMs(response);
    const waitMs = Math.max(retryAfterMs, 1500 * 2 ** (attempt - 1));
    console.warn(
      `[importPicturePackFromRoyaltyFree] Download throttled (${response.status}). Retrying in ${Math.round(waitMs / 1000)}s (attempt ${attempt}/${maxAttempts}).`
    );
    await delay(waitMs);
  }
  throw new Error(`Failed to download ${url}`);
}

function manualRemote(entry, role) {
  const manual = role === 'main' ? entry.mainSource : entry.imposterSource;
  if (!manual) return null;
  const provider = manual.provider || inferManualProvider(manual.licenseType);
  const attribution = buildAttributionFromProvider(provider, {
    ...manual,
    id: manual.providerId || manual.id,
    providerId: manual.providerId || manual.id,
    photographer: manual.contributor,
    photographer_url: manual.contributorProfile || manual.profileUrl || '',
    user: manual.contributor,
    pageURL: manual.pageUrl,
    url: manual.pageUrl,
    sourcePageUrl: manual.pageUrl,
    pageUrl: manual.pageUrl,
    artist: manual.artist || manual.contributor,
    descriptionUrl: manual.pageUrl,
    title: manual.title || manual.providerId || '',
    licenseShortName: manual.licenseShortName || manual.license || manual.licenseType || '',
    nasa_id: manual.nasa_id || manual.providerId || manual.id,
    credit: manual.credit || manual.attributionText || manual.contributor,
  });
  const label = role === 'main' ? 'sourceMain' : 'sourceImposter';
  const problems = collectSourceProblems(attribution, label, {
    main: entry.main,
    imposter: entry.imposter,
    hint: entry.hint,
  });
  if (problems.length > 0) {
    throw new Error(`Invalid ${label} for ${entry.entryId}:\n- ${problems.join('\n- ')}`);
  }
  return {
    remote: {
      sourceId: `${provider}:manual:${attribution.providerId}`,
      downloadUrl: manual.fileUrl,
      sourcePageUrl: attribution.sourcePageUrl,
      attribution,
    },
    selectedQuery: manual.pageUrl,
    usedRelaxedDedup: false,
    provider,
  };
}

async function resolvePictureSide({
  entry,
  role,
  query,
  fallbackValue,
  providerCandidates,
  usedIds,
  allowAdult,
  relaxedUsedIds,
}) {
  const manualResult = manualRemote(entry, role);
  if (manualResult) return manualResult;

  const queryCandidates = buildQueryCandidates(query, {
    groupId: entry.groupId,
    fallbackValue,
  });
  const result = await findRemoteImageAcrossProviders({
    providerCandidates,
    queryCandidates,
    usedIds,
    allowAdult,
    relaxedUsedIds,
  });
  if (!result) {
    throw new Error(
      `No image results found for ${role} query "${query}" (entry ${entry.entryId}). Tried providers [${providerCandidates
        .map((candidate) => candidate.provider)
        .join(', ')}], queries [${queryCandidates.join(', ')}]`
    );
  }
  const label = role === 'main' ? 'sourceMain' : 'sourceImposter';
  const problems = collectSourceProblems(result.remote.attribution, label, {
    main: entry.main,
    imposter: entry.imposter,
    hint: entry.hint,
  });
  if (problems.length > 0) {
    throw new Error(`Invalid ${label} for ${entry.entryId}:\n- ${problems.join('\n- ')}`);
  }
  return result;
}

function runNodeScript(scriptPath) {
  const result = spawnSync('node', [scriptPath], {
    cwd: repoRoot,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`${path.basename(scriptPath)} failed with exit code ${result.status}`);
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    usage();
    process.exit(1);
  }

  if (options.help) {
    usage();
    process.exit(0);
  }

  if (!options.specPath) {
    usage();
    process.exit(1);
  }

  assertSupportedProvider(options.provider, 'provider');
  if (options.fallbackProvider) assertSupportedProvider(options.fallbackProvider, 'fallback provider');
  if (options.fallbackProvider && options.fallbackProvider === options.provider) {
    throw new Error('Fallback provider must differ from primary provider.');
  }

  const apiKey = apiKeyForProvider(options.provider, options.apiKey, 'API key', '--api-key');
  const fallbackApiKey = options.fallbackProvider
    ? apiKeyForProvider(options.fallbackProvider, options.fallbackApiKey, 'fallback API key', '--fallback-api-key')
    : '';

  const { parsed: spec, absolutePath: specAbsolutePath } = readSpec(options.specPath);
  const normalized = validateAndNormalizeSpec(spec, options);

  const packDir = path.join(picturePacksRoot, normalized.packId);
  const imagesDir = path.join(packDir, 'images');
  const manifestPath = path.join(packDir, 'manifest.json');
  const attributionPath = path.join(packDir, 'import-attribution.json');

  if (fs.existsSync(manifestPath) && !options.overwrite) {
    throw new Error(`Manifest already exists at ${manifestPath}. Re-run with --overwrite to replace it.`);
  }

  if (!options.dryRun) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }

  const usedSourceIds = new Set();
  const manifestEntries = [];
  const attributionEntries = [];

  console.log(`[importPicturePackFromRoyaltyFree] Provider: ${options.provider}`);
  console.log(`[importPicturePackFromRoyaltyFree] Spec:     ${specAbsolutePath}`);
  console.log(`[importPicturePackFromRoyaltyFree] Pack:     ${normalized.packId}`);
  console.log(`[importPicturePackFromRoyaltyFree] Entries:  ${normalized.entries.length}`);
  if (options.fallbackProvider) {
    console.log(`[importPicturePackFromRoyaltyFree] Fallback provider: ${options.fallbackProvider}`);
  }

  const providerCandidates = [
    { provider: options.provider, apiKey },
    ...(options.fallbackProvider ? [{ provider: options.fallbackProvider, apiKey: fallbackApiKey }] : []),
  ];

  for (let i = 0; i < normalized.entries.length; i += 1) {
    const entry = normalized.entries[i];
    console.log(`- [${i + 1}/${normalized.entries.length}] ${entry.entryId}`);

    const mainResult = await resolvePictureSide({
      entry,
      role: 'main',
      query: entry.mainQuery,
      fallbackValue: entry.main,
      providerCandidates,
      usedIds: usedSourceIds,
      allowAdult: options.allowAdult,
    });
    const mainRemote = mainResult.remote;
    usedSourceIds.add(mainRemote.sourceId);

    const imposterResult = await resolvePictureSide({
      entry,
      role: 'imposter',
      query: entry.imposterQuery,
      fallbackValue: entry.imposter,
      providerCandidates,
      usedIds: usedSourceIds,
      allowAdult: options.allowAdult,
      relaxedUsedIds: new Set([mainRemote.sourceId]),
    });
    const imposterRemote = imposterResult.remote;
    usedSourceIds.add(imposterRemote.sourceId);

    let mainMediaFile = '';
    let imposterMediaFile = '';

    if (!options.dryRun) {
      const mainAsset = await downloadBinary(mainRemote.downloadUrl);
      await delay(400);
      const mainExt = detectExtension(mainRemote.downloadUrl, mainAsset.contentType);
      mainMediaFile = `${toSafeFilename(entry.entryId)}-main${mainExt}`;
      fs.writeFileSync(path.join(imagesDir, mainMediaFile), mainAsset.buffer);

      const imposterAsset = await downloadBinary(imposterRemote.downloadUrl);
      await delay(400);
      const imposterExt = detectExtension(imposterRemote.downloadUrl, imposterAsset.contentType);
      imposterMediaFile = `${toSafeFilename(entry.entryId)}-imposter${imposterExt}`;
      fs.writeFileSync(path.join(imagesDir, imposterMediaFile), imposterAsset.buffer);
    } else {
      mainMediaFile = `${toSafeFilename(entry.entryId)}-main.jpg`;
      imposterMediaFile = `${toSafeFilename(entry.entryId)}-imposter.jpg`;
    }

    manifestEntries.push({
      entryId: entry.entryId,
      groupId: entry.groupId,
      groupName: entry.groupName,
      hint: entry.hint,
      main: entry.main,
      imposter: entry.imposter,
      mainMediaFile,
      imposterMediaFile,
      previewLabel: entry.previewLabel,
      ...(entry.adultOnly ? { adultOnly: true } : {}),
      sourceMain: mainRemote.attribution,
      sourceImposter: imposterRemote.attribution,
    });

    attributionEntries.push({
      entryId: entry.entryId,
      mainQuery: entry.mainQuery,
      imposterQuery: entry.imposterQuery,
      selectedMainQuery: mainResult.selectedQuery,
      selectedImposterQuery: imposterResult.selectedQuery,
      selectedMainProvider: mainResult.provider,
      selectedImposterProvider: imposterResult.provider,
      relaxedDedupMain: mainResult.usedRelaxedDedup,
      relaxedDedupImposter: imposterResult.usedRelaxedDedup,
      sourceMain: mainRemote.attribution,
      sourceImposter: imposterRemote.attribution,
    });
  }

  const manifest = {
    id: normalized.packId,
    version: 1,
    label: normalized.label,
    category: 'picture',
    releaseChannel: normalized.releaseChannel,
    enabled: normalized.enabled,
    basePath: `/assets/graphic-packs/picture/${normalized.packId}/images`,
    entries: manifestEntries,
  };

  const attribution = {
    generatedAt: new Date().toISOString(),
    provider: options.provider,
    specPath: path.relative(repoRoot, specAbsolutePath),
    packId: normalized.packId,
    label: normalized.label,
    entries: attributionEntries,
  };

  if (options.dryRun) {
    console.log('');
    console.log('[dry-run] Manifest preview:');
    console.log(JSON.stringify(manifest, null, 2));
    process.exit(0);
  }

  fs.mkdirSync(packDir, { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  fs.writeFileSync(attributionPath, `${JSON.stringify(attribution, null, 2)}\n`, 'utf8');

  console.log(`[importPicturePackFromRoyaltyFree] Wrote manifest: ${manifestPath}`);
  console.log(`[importPicturePackFromRoyaltyFree] Wrote attribution log: ${attributionPath}`);

  const writtenManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const lintResult = lintManifest(writtenManifest, { repoRoot, checkFiles: true });
  if (!lintResult.ok) {
    throw new Error(`Imported manifest failed license lint:\n- ${lintResult.problems.join('\n- ')}`);
  }

  if (options.lint) {
    runNodeScript(path.join(repoRoot, 'scripts', 'lintPictureDlcManifests.cjs'));
  }
  if (options.sync) {
    runNodeScript(path.join(repoRoot, 'scripts', 'syncPictureDlcManifests.cjs'));
  }
}

main().catch((error) => {
  console.error(`[importPicturePackFromRoyaltyFree] ${error.message}`);
  process.exit(1);
});
