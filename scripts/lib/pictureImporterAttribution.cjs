const { ALLOWED_LICENSE_TYPES, ALLOWED_SUBJECT_RIGHTS, collectSourceProblems } = require('./pictureManifestLicense.cjs');

function stripHtml(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function subjectRightsFrom(value) {
  const text = String(value || '').trim();
  return text || 'none';
}

function completeSource(source) {
  return {
    provider: source.provider,
    providerId: String(source.providerId || '').trim(),
    contributor: String(source.contributor || '').trim(),
    contributorProfile: String(source.contributorProfile || '').trim(),
    sourcePageUrl: String(source.sourcePageUrl || '').trim(),
    license: String(source.license || '').trim(),
    licenseUrl: String(source.licenseUrl || '').trim(),
    licenseType: source.licenseType,
    attributionRequired: source.attributionRequired === true,
    attributionText: String(source.attributionText || '').trim(),
    subjectRights: subjectRightsFrom(source.subjectRights),
    rightsNotes: String(source.rightsNotes || ''),
  };
}

function licenseTypeFromWikimedia(licenseShortName) {
  const raw = stripHtml(licenseShortName);
  if (!raw) {
    throw new Error('Wikimedia license is missing');
  }

  const spaced = raw
    .toLowerCase()
    .replace(/[_]+/g, ' ')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    /\bnc\b|non ?commercial/.test(spaced) ||
    /\bnd\b|no derivatives/.test(spaced) ||
    /all rights reserved/.test(spaced)
  ) {
    throw new Error(`Wikimedia license "${raw}" is not an allowed license`);
  }

  let mapped = '';
  if (/\bcc\s*0\b|\bcc0\b|creative commons zero|cc zero/.test(spaced)) {
    mapped = 'cc0';
  } else if (/public domain|\bpdm\b|^pd$|^pd /.test(spaced)) {
    mapped = 'public-domain';
  } else {
    const compact = spaced.replace(/\s+/g, '');
    if (compact.includes('ccbysa') || /attribution share ?alike/.test(spaced)) {
      mapped = 'cc-by-sa';
    } else if (compact.includes('ccby') || /^attribution\b/.test(spaced)) {
      mapped = 'cc-by';
    }
  }

  if (!mapped || !ALLOWED_LICENSE_TYPES.includes(mapped)) {
    throw new Error(`Wikimedia license "${raw}" cannot be mapped to an allowed license`);
  }
  return mapped;
}

function canonicalLicenseUrl(licenseType, licenseShortName) {
  const version = String(licenseShortName || '').match(/(\d+\.\d+)/);
  if (licenseType === 'cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  if (licenseType === 'public-domain') return 'https://creativecommons.org/publicdomain/mark/1.0/';
  if (licenseType === 'cc-by') {
    return `https://creativecommons.org/licenses/by/${version ? version[1] : '4.0'}/`;
  }
  if (licenseType === 'cc-by-sa') {
    return `https://creativecommons.org/licenses/by-sa/${version ? version[1] : '4.0'}/`;
  }
  if (licenseType === 'pexels') return 'https://www.pexels.com/license/';
  if (licenseType === 'pixabay') return 'https://pixabay.com/service/license-summary/';
  if (licenseType === 'unsplash') return 'https://unsplash.com/license';
  if (licenseType === 'nasa') return 'https://www.nasa.gov/nasa-brand-center/images-and-media/';
  if (licenseType === 'smithsonian-cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  return '';
}

function humanLicenseLabel(licenseShortName, licenseType) {
  const raw = stripHtml(licenseShortName);
  if (raw && raw.toLowerCase() !== licenseType) return raw;
  if (licenseType === 'cc0') return 'CC0';
  if (licenseType === 'public-domain') return 'Public domain';
  if (licenseType === 'cc-by') return 'CC BY';
  if (licenseType === 'cc-by-sa') return 'CC BY-SA';
  return raw;
}

function commonsFilePage(title) {
  const cleaned = String(title || '').trim();
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  const encoded = encodeURIComponent(cleaned).replace(/%3A/g, ':').replace(/%2F/g, '/');
  return `https://commons.wikimedia.org/wiki/${encoded}`;
}

function commonsDisplayTitle(title) {
  const display = String(title || 'Wikimedia Commons file')
    .replace(/^File:/i, '')
    .replace(/_/g, ' ')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .trim();
  return display || 'Wikimedia Commons file';
}

function firstText(values) {
  for (const value of values) {
    const text = stripHtml(value);
    if (text) return text.split('\n')[0].trim();
  }
  return '';
}

function finishAttribution(provider, source) {
  const block = completeSource(source);
  if (block.subjectRights && !ALLOWED_SUBJECT_RIGHTS.includes(block.subjectRights)) {
    const problems = collectSourceProblems(block, provider);
    throw new Error(`Incomplete ${provider} license source: ${problems.join('; ')}`);
  }
  const problems = collectSourceProblems(block, provider);
  if (problems.length > 0) {
    throw new Error(`Incomplete ${provider} license source: ${problems.join('; ')}`);
  }
  return block;
}

function buildPexelsAttribution(raw) {
  const id = raw.id ?? raw.providerId ?? '';
  const contributor = firstText([raw.photographer, raw.contributor]);
  const sourcePageUrl =
    firstText([raw.url, raw.sourcePageUrl, raw.pageUrl]) || (id ? `https://www.pexels.com/photo/${id}/` : '');
  return finishAttribution('pexels', {
    provider: 'pexels',
    providerId: id,
    contributor,
    contributorProfile: raw.photographer_url || raw.photographerUrl || raw.contributorProfile || '',
    sourcePageUrl,
    license: 'Pexels License',
    licenseUrl: 'https://www.pexels.com/license/',
    licenseType: 'pexels',
    attributionRequired: false,
    attributionText: raw.attributionText || contributor,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes,
  });
}

function buildPixabayAttribution(raw) {
  const id = raw.id ?? raw.providerId ?? '';
  const contributor = firstText([raw.user, raw.contributor]);
  const userId = raw.user_id || raw.userId || '';
  const sourcePageUrl = firstText([raw.pageURL, raw.pageUrl, raw.sourcePageUrl, raw.url]);
  const contributorProfile =
    raw.contributorProfile || (contributor && userId ? `https://pixabay.com/users/${contributor}-${userId}/` : '');
  return finishAttribution('pixabay', {
    provider: 'pixabay',
    providerId: id,
    contributor,
    contributorProfile,
    sourcePageUrl,
    license: 'Pixabay Content License',
    licenseUrl: 'https://pixabay.com/service/license-summary/',
    licenseType: 'pixabay',
    attributionRequired: false,
    attributionText: raw.attributionText || contributor,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes,
  });
}

function buildWikimediaAttribution(raw) {
  const title = String(raw.title || raw.providerId || '').trim();
  const artist = firstText([raw.artist, raw.contributor, raw.credit]);
  const licenseShortName = String(raw.licenseShortName || raw.license || raw.licenseType || '').trim();
  const licenseType = licenseTypeFromWikimedia(licenseShortName);
  const licenseLabel = humanLicenseLabel(licenseShortName, licenseType);
  const sourcePageUrl =
    firstText([raw.descriptionUrl, raw.descriptionurl, raw.sourcePageUrl, raw.pageUrl, raw.url]) ||
    commonsFilePage(title);
  const displayTitle = commonsDisplayTitle(raw.objectName || title);
  const attributionRequired = licenseType === 'cc-by' || licenseType === 'cc-by-sa';
  const attributionText = artist
    ? `${displayTitle} by ${artist}, ${licenseLabel}`
    : `${displayTitle}, ${licenseLabel}`;
  return finishAttribution('wikimedia', {
    provider: 'wikimedia',
    providerId: title || raw.pageId || raw.pageid || sourcePageUrl,
    contributor: artist || 'Wikimedia Commons',
    contributorProfile: raw.contributorProfile || raw.artistUrl || '',
    sourcePageUrl,
    license: licenseLabel,
    licenseUrl: firstText([raw.licenseUrl]) || canonicalLicenseUrl(licenseType, licenseShortName),
    licenseType,
    attributionRequired,
    attributionText,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes,
  });
}

function nasaRecord(raw) {
  if (Array.isArray(raw?.data) && raw.data[0] && typeof raw.data[0] === 'object') {
    return raw.data[0];
  }
  return raw || {};
}

function nasaCreditLine(raw) {
  const data = nasaRecord(raw);
  const description = String(data.description || raw.description || '');
  const credited = description.match(/(?:^|\n)\s*(?:credit|credits)\s*:\s*(.+)/i);
  return (
    firstText([
      raw.credit,
      data.credit,
      raw.photographer,
      data.photographer,
      raw.secondary_creator,
      data.secondary_creator,
      credited ? credited[1] : '',
      raw.attributionText,
      data.center ? `NASA/${data.center}` : '',
      raw.center ? `NASA/${raw.center}` : '',
      raw.contributor,
      'NASA',
    ]) || 'NASA'
  );
}

function buildNasaAttribution(raw) {
  const data = nasaRecord(raw);
  const nasaId = String(raw.nasa_id || data.nasa_id || raw.providerId || raw.id || '').trim();
  const credit = nasaCreditLine(raw);
  const sourcePageUrl =
    firstText([raw.sourcePageUrl, raw.pageUrl, raw.url]) ||
    (nasaId ? `https://images.nasa.gov/details-${encodeURIComponent(nasaId)}` : '');
  return finishAttribution('nasa', {
    provider: 'nasa',
    providerId: nasaId || sourcePageUrl,
    contributor: credit,
    contributorProfile: raw.contributorProfile || 'https://www.nasa.gov/',
    sourcePageUrl,
    license: 'NASA Media Usage Guidelines',
    licenseUrl: raw.licenseUrl || canonicalLicenseUrl('nasa'),
    licenseType: 'nasa',
    attributionRequired: true,
    attributionText: credit,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes == null ? 'NASA image. Do not imply NASA endorsement.' : raw.rightsNotes,
  });
}

function buildUnsplashAttribution(raw) {
  const contributor = firstText([raw.contributor, raw.photographer, raw.user, raw.name]);
  const sourcePageUrl = firstText([raw.pageUrl, raw.sourcePageUrl, raw.url]);
  return finishAttribution('unsplash', {
    provider: 'unsplash',
    providerId: raw.providerId || raw.id || sourcePageUrl,
    contributor,
    contributorProfile: raw.contributorProfile || raw.photographer_url || raw.profileUrl || '',
    sourcePageUrl,
    license: raw.license || 'Unsplash License',
    licenseUrl: raw.licenseUrl || canonicalLicenseUrl('unsplash'),
    licenseType: 'unsplash',
    attributionRequired: false,
    attributionText: raw.attributionText || contributor,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes,
  });
}

function buildSmithsonianAttribution(raw) {
  const contributor = firstText([raw.contributor, raw.artist, raw.credit]);
  const sourcePageUrl = firstText([raw.pageUrl, raw.sourcePageUrl, raw.url]);
  return finishAttribution('smithsonian', {
    provider: 'smithsonian',
    providerId: raw.providerId || raw.id || sourcePageUrl,
    contributor,
    contributorProfile: raw.contributorProfile || '',
    sourcePageUrl,
    license: raw.license || 'CC0',
    licenseUrl: raw.licenseUrl || canonicalLicenseUrl('smithsonian-cc0'),
    licenseType: 'smithsonian-cc0',
    attributionRequired: false,
    attributionText: raw.attributionText || contributor,
    subjectRights: raw.subjectRights,
    rightsNotes: raw.rightsNotes,
  });
}

function buildAttributionFromProvider(provider, raw = {}) {
  const normalized = String(provider || raw.provider || '').trim().toLowerCase();
  if (normalized === 'pexels') return buildPexelsAttribution(raw);
  if (normalized === 'pixabay') return buildPixabayAttribution(raw);
  if (normalized === 'wikimedia') return buildWikimediaAttribution(raw);
  if (normalized === 'nasa') return buildNasaAttribution(raw);
  if (normalized === 'unsplash') return buildUnsplashAttribution(raw);
  if (normalized === 'smithsonian') return buildSmithsonianAttribution(raw);
  throw new Error(`Unsupported license provider "${normalized}"`);
}

function isNasaLogoCandidate(raw) {
  const data = nasaRecord(raw);
  const keywords = Array.isArray(data.keywords) ? data.keywords : [];
  const text = [data.title, data.description, data.nasa_id, raw?.title, raw?.description, ...keywords]
    .filter(Boolean)
    .join(' ');
  return /\blogos?\b|\binsignia\b|\bmeatball\b|\bemblem\b|\bnasa identifier\b|\bworm logo\b|\bnasa worm\b/i.test(text);
}

function normalizeSearchQuery(value) {
  return String(value || '')
    .replace(/[\/_]+/g, ' ')
    .replace(/[^\w\s,-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pushUnique(values, candidate) {
  const normalized = normalizeSearchQuery(candidate);
  if (!normalized) return;
  if (!values.includes(normalized)) values.push(normalized);
}

function buildQueryCandidates(primaryQuery, { groupId = '', fallbackValue = '' } = {}) {
  const candidates = [];
  const normalizedPrimary = normalizeSearchQuery(primaryQuery);
  const normalizedFallback = normalizeSearchQuery(fallbackValue);
  const commaTrimmed = normalizedPrimary.split(',')[0].trim();

  pushUnique(candidates, normalizedPrimary);
  pushUnique(candidates, commaTrimmed);
  pushUnique(candidates, normalizedFallback);

  const words = commaTrimmed.split(' ').filter(Boolean);
  if (words.length === 2) {
    pushUnique(candidates, `${commaTrimmed} portrait`);
    pushUnique(candidates, `${commaTrimmed} person`);
  }

  if (groupId === 'places') {
    pushUnique(candidates, `${commaTrimmed} landmark`);
    pushUnique(candidates, `${commaTrimmed} skyline`);
  } else if (groupId === 'animals') {
    pushUnique(candidates, `${commaTrimmed} wildlife`);
    pushUnique(candidates, `${commaTrimmed} animal`);
  } else if (groupId === 'foods') {
    pushUnique(candidates, `${commaTrimmed} food`);
    pushUnique(candidates, `${commaTrimmed} dish`);
  }

  pushUnique(candidates, `${commaTrimmed} photo`);

  return candidates;
}

module.exports = {
  licenseTypeFromWikimedia,
  buildAttributionFromProvider,
  buildQueryCandidates,
  isNasaLogoCandidate,
  canonicalLicenseUrl,
};
