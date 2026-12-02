import { fnv1a32Hex, isValidPromptId } from '../../prompts/promptId.js';

export const LAYER_HISTORY_PREFIX = 'box-layer';
export const BOX_ROUND_KEY_PREFIX = 'boxonfire';

export function makeLayerHistoryId(entryId) {
  return `${LAYER_HISTORY_PREFIX}:${fnv1a32Hex(String(entryId ?? ''))}`;
}

function boxMaterial(box) {
  if (!box || box.empty) return 'empty';
  const layers = box.layers || {};
  const parts = Object.keys(layers)
    .filter((slot) => layers[slot])
    .sort()
    .map((slot) => `${slot}=${layers[slot]}`);
  if (box.tint) parts.push(`tint=${box.tint}`);
  return parts.join('|');
}

export function makeBoxId(box) {
  return `${BOX_ROUND_KEY_PREFIX}:${fnv1a32Hex(boxMaterial(box))}`;
}

export function makeBoxRoundKey(boxes = []) {
  const material = boxes.map(boxMaterial).sort().join('\n');
  return `${BOX_ROUND_KEY_PREFIX}:${fnv1a32Hex(material)}`;
}

export function collectBoxLayerHistoryIds(boxesByPlayerId = {}) {
  const ids = new Set();
  for (const box of Object.values(boxesByPlayerId || {})) {
    for (const id of box?.layerHistoryIds || []) {
      if (isValidPromptId(id)) ids.add(id);
    }
  }
  return [...ids].sort();
}
