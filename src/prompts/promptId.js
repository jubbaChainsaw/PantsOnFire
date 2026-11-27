export const PROMPT_ID_PATTERN = /^[a-z0-9-]+:[0-9a-f]{8}$/;

export function normalizePromptText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function fnv1a32Hex(value) {
  let hash = 0x811c9dc5;
  const input = String(value ?? '');
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function makePromptId(packId, prompt = {}) {
  const pack = normalizePromptText(packId).replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  const material = [
    normalizePromptText(prompt.hint),
    normalizePromptText(prompt.main),
    normalizePromptText(prompt.imposter),
  ].join('\n');
  return `${pack}:${fnv1a32Hex(material)}`;
}

export function isValidPromptId(value) {
  return typeof value === 'string' && PROMPT_ID_PATTERN.test(value);
}