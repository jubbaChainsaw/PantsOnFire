const TRUSTED_HTTPS_ORIGINS = new Set([
  'https://www.pantsonfire.app',
  'https://pantsonfire.app',
]);

export function documentUrlFromEvent(event) {
  return String(event?.nativeEvent?.url || event?.url || '').trim();
}

export function isTrustedGameDocument(url) {
  const value = String(url || '').trim();
  if (!value) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) return false;
  if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
    const origin = `${parsed.protocol}//${parsed.host}`;
    if (TRUSTED_HTTPS_ORIGINS.has(origin)) return parsed.protocol === 'https:';
    const local = parsed.hostname === 'localhost'
      || parsed.hostname === '127.0.0.1'
      || parsed.hostname === '10.0.2.2';
    return local && (parsed.protocol === 'http:' || parsed.protocol === 'https:');
  }
  if (parsed.protocol !== 'file:') return false;
  let pathname = parsed.pathname || '';
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (pathname.includes('..') || pathname.includes('\\')) return false;
  return /\/android_asset\/pof-web(\/|$)/.test(pathname)
    || /\/pof-cached-web(\/|$)/.test(pathname);
}

export function audioCaptureResources(resources = []) {
  return (Array.isArray(resources) ? resources : []).filter((resource) => (
    /AUDIO_CAPTURE/i.test(String(resource)) || String(resource).toLowerCase() === 'microphone'
  ));
}
