export function normalizeCode(raw = '') {
  return String(raw || '').trim().toUpperCase();
}
