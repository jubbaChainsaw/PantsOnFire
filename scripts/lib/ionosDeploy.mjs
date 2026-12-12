/**
 * Pure upload plan for the IONOS web deploy.
 * Content files go first. The manifest, index, htaccess and stamps go last,
 * and the build stamp is the final entry so a client never sees a new stamp
 * pointing at an old manifest.
 */

export const ENTRY_ORDER = Object.freeze([
  'web-offline-manifest.json',
  'index.html',
  '.htaccess',
  'shell-version.json',
  'build-stamp.json',
]);

const ENTRY_SET = new Set(ENTRY_ORDER);

export function assertSafeDeployPath(rel) {
  const value = String(rel || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (
    !value
    || value.startsWith('/')
    || value.split('/').includes('..')
    || /[\0\r\n"'`]/.test(value)
    || value.includes(' ')
  ) {
    throw new Error(`unsafe-deploy-path:${value}`);
  }
  return value;
}

export function planUpload({ localFiles = [], remoteManifest = null } = {}) {
  const remoteFiles = Array.isArray(remoteManifest?.files) ? remoteManifest.files : null;
  const remoteByPath = new Map();
  if (remoteFiles) {
    for (const row of remoteFiles) {
      const safe = assertSafeDeployPath(row?.path);
      remoteByPath.set(safe, String(row?.sha256 || ''));
    }
  }
  const local = [];
  for (const row of localFiles) {
    const safe = assertSafeDeployPath(row?.path);
    local.push({ path: safe, sha256: String(row?.sha256 || ''), bytes: Number(row?.bytes || 0) });
  }
  const localPaths = new Set(local.map((row) => row.path));
  const changed = (row) => !remoteFiles || remoteByPath.get(row.path) !== row.sha256;
  const content = local.filter((row) => !ENTRY_SET.has(row.path) && changed(row));
  const entries = ENTRY_ORDER
    .map((name) => local.find((row) => row.path === name))
    .filter(Boolean);
  const retired = remoteFiles
    ? [...remoteByPath.keys()].filter((name) => (
      !localPaths.has(name)
      && (name.startsWith('_app/') || name.startsWith('assets/'))
    ))
    : [];
  return {
    full: !remoteFiles,
    content,
    entries,
    retired,
  };
}

export function tempNameFor(rel) {
  const safe = assertSafeDeployPath(rel);
  return `.pof-upload-${safe.replace(/[^\w.-]+/g, '_')}.tmp`;
}
