const HEAVY_MEDIA = /\.(mp4|webm|mp3)$/i;

export function isSafeCachePath(rel) {
  const value = String(rel || '').replace(/\\/g, '/').replace(/^\//, '');
  if (!value || value.startsWith('/') || value.split('/').includes('..') || value.includes('\0')) return false;
  return true;
}

export function shouldStageFile(row, { metered = false } = {}) {
  if (!isSafeCachePath(row?.path)) return false;
  if (metered && HEAVY_MEDIA.test(String(row.path))) return false;
  return true;
}

export function planCachePromotion({
  liveBuildId = '',
  cachedBuildId = '',
  manifest = null,
  metered = false,
} = {}) {
  if (!manifest || !Array.isArray(manifest.files) || manifest.files.length === 0) {
    return { action: 'abort', reason: 'missing-manifest' };
  }
  const live = String(liveBuildId || '');
  const published = String(manifest.buildId || '');
  if (live && published && live !== published) {
    return { action: 'abort', reason: 'stamp-mismatch' };
  }
  if (live && cachedBuildId && live === String(cachedBuildId)) {
    return { action: 'skip', reason: 'already-current' };
  }
  const files = manifest.files.filter((row) => shouldStageFile(row, { metered }));
  if (!files.some((row) => String(row.path).replace(/^\//, '') === 'index.html')) {
    return { action: 'abort', reason: 'missing-index' };
  }
  return { action: 'stage', files };
}

export function cacheRecoveryAction({ cacheIndexExists = false, previousIndexExists = false } = {}) {
  if (cacheIndexExists) return 'keep';
  if (previousIndexExists) return 'restore-previous';
  return 'none';
}
