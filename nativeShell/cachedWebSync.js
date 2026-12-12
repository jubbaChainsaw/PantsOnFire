import * as FileSystem from 'expo-file-system/legacy';
import { sha256HexSync } from './contentPackSafety.js';
import { cacheRecoveryAction, planCachePromotion } from './cachedWebSyncPlan.js';

const CACHE_ROOT = `${FileSystem.documentDirectory}pof-cached-web/`;
const STAGING_ROOT = `${FileSystem.documentDirectory}pof-cached-web-staging/`;
const PREVIOUS_ROOT = `${FileSystem.documentDirectory}pof-cached-web-previous/`;
const CACHE_META_PATH = `${CACHE_ROOT}cache-meta.json`;
const CACHE_INDEX = `${CACHE_ROOT}index.html`;
const PREFS_PATH = `${FileSystem.documentDirectory}pof-shell-prefs.json`;

export const BUNDLED_BUILD_STAMP_URI = 'file:///android_asset/pof-web/build-stamp.json';

export async function readShellPrefs() {
  try {
    const info = await FileSystem.getInfoAsync(PREFS_PATH);
    if (!info.exists) return { gameSourceMode: 'auto' };
    const raw = await FileSystem.readAsStringAsync(PREFS_PATH);
    const parsed = JSON.parse(raw);
    const mode = String(parsed?.gameSourceMode || 'auto').trim().toLowerCase();
    return {
      gameSourceMode: mode === 'bundled' || mode === 'live' ? mode : 'auto',
    };
  } catch {
    return { gameSourceMode: 'auto' };
  }
}

export async function writeShellPrefs(partial) {
  const current = await readShellPrefs();
  const next = { ...current, ...partial };
  await FileSystem.writeAsStringAsync(PREFS_PATH, JSON.stringify(next));
  return next;
}

export async function fetchJson(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function readBundledBuildMeta() {
  const fromAsset = await fetchJson(`${BUNDLED_BUILD_STAMP_URI}?t=${Date.now()}`);
  if (fromAsset) return fromAsset;
  return null;
}

export async function readCachedBuildMeta() {
  try {
    const info = await FileSystem.getInfoAsync(CACHE_META_PATH);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(CACHE_META_PATH);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function cachedIndexExists() {
  const info = await FileSystem.getInfoAsync(CACHE_INDEX);
  return Boolean(info.exists);
}

export function cachedGameUri() {
  return `${CACHE_INDEX}?t=${Date.now()}`;
}

function bytesFromBase64(value) {
  const binary = globalThis.atob(String(value || ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function runPool(items, limit, worker) {
  const queue = [...items];
  const runners = Array.from({ length: Math.max(1, Math.min(limit, queue.length || 1)) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (item) await worker(item);
    }
  });
  await Promise.all(runners);
}

export async function recoverPreviousCacheIfNeeded() {
  const cache = await FileSystem.getInfoAsync(CACHE_INDEX);
  const previous = await FileSystem.getInfoAsync(`${PREVIOUS_ROOT}index.html`);
  const action = cacheRecoveryAction({
    cacheIndexExists: Boolean(cache.exists),
    previousIndexExists: Boolean(previous.exists),
  });
  if (action !== 'restore-previous') return action;
  await FileSystem.deleteAsync(CACHE_ROOT, { idempotent: true });
  await FileSystem.moveAsync({ from: PREVIOUS_ROOT, to: CACHE_ROOT });
  return 'restored';
}

export async function syncCachedWebFromLive({ productionBaseUrl, liveMeta, metered = false }) {
  const base = String(productionBaseUrl || '').trim().replace(/\/$/, '');
  if (!base || !liveMeta) return false;
  const liveBuildId = String(liveMeta.webBuildStamp || liveMeta.webBuildSha || '');
  const cached = await readCachedBuildMeta();
  const bust = encodeURIComponent(liveBuildId || Date.now());
  const manifest = await fetchJson(`${base}/web-offline-manifest.json?pof_build=${bust}`, 12000);
  const decision = planCachePromotion({
    liveBuildId,
    cachedBuildId: cached?.webBuildStamp || cached?.webBuildSha || '',
    manifest,
    metered,
  });
  if (decision.action === 'skip') return true;
  if (decision.action !== 'stage') return false;

  await FileSystem.deleteAsync(STAGING_ROOT, { idempotent: true });
  await FileSystem.makeDirectoryAsync(STAGING_ROOT, { intermediates: true });
  try {
    await runPool(decision.files, 4, async (row) => {
      const rel = String(row.path || '').replace(/^\//, '');
      const target = `${STAGING_ROOT}${rel}`;
      const slash = target.lastIndexOf('/');
      if (slash > 0) {
        await FileSystem.makeDirectoryAsync(target.slice(0, slash), { intermediates: true });
      }
      const downloaded = await FileSystem.downloadAsync(`${base}/${rel}?pof_build=${bust}`, target);
      if (downloaded?.status && downloaded.status !== 200) {
        throw new Error(`cache-download-${downloaded.status}`);
      }
      if (row.sha256) {
        const encoded = await FileSystem.readAsStringAsync(target, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const actual = sha256HexSync(bytesFromBase64(encoded));
        if (actual !== String(row.sha256)) throw new Error(`cache-hash-mismatch:${rel}`);
      }
    });
    const stagedIndex = await FileSystem.getInfoAsync(`${STAGING_ROOT}index.html`);
    if (!stagedIndex.exists) throw new Error('cache-missing-index');
    await FileSystem.deleteAsync(PREVIOUS_ROOT, { idempotent: true });
    const current = await FileSystem.getInfoAsync(CACHE_ROOT);
    if (current.exists) {
      await FileSystem.moveAsync({ from: CACHE_ROOT, to: PREVIOUS_ROOT });
    }
    await FileSystem.moveAsync({ from: STAGING_ROOT, to: CACHE_ROOT });
    await FileSystem.writeAsStringAsync(
      CACHE_META_PATH,
      JSON.stringify({
        ...liveMeta,
        cachedAt: new Date().toISOString(),
      }),
    );
    return true;
  } catch (error) {
    await FileSystem.deleteAsync(STAGING_ROOT, { idempotent: true });
    await recoverPreviousCacheIfNeeded();
    console.error('[cached-web] sync aborted', error);
    return false;
  }
}
