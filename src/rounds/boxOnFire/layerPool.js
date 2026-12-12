import { makeLayerHistoryId } from './layerHistoryIds.js';
import { MASHUP_LAYER_MANIFESTS } from '../../data/generatedMashupLayerManifests.js';

export const LAYER_SLOTS = Object.freeze(['background', 'container', 'subject', 'headwear', 'held']);
export const MIN_LAYERS_FOR_LAUNCH = Object.freeze({ background: 4, container: 6, subject: 12, headwear: 6, held: 6 });

export function buildLayerPool(manifests = [], { adultMode = false } = {}) {
  const pool = Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, []]));
  const seen = new Set();
  for (const manifest of manifests || []) {
    if (!manifest || manifest.enabled === false || manifest.category !== 'mashup-layers') continue;
    const base = String(manifest.basePath || '').replace(/\/+$/, '');
    for (const entry of manifest.entries || []) {
      if (!entry?.entryId || !pool[entry.slot]) continue;
      if (entry.adultOnly && !adultMode) continue;
      if (seen.has(entry.entryId)) continue;
      seen.add(entry.entryId);
      const historyId = makeLayerHistoryId(entry.entryId);
      pool[entry.slot].push({
        ...entry,
        id: historyId,
        historyId,
        packId: manifest.id,
        src: `${base}/${entry.file}`,
        frontSrc: entry.frontFile ? `${base}/${entry.frontFile}` : null,
      });
    }
  }
  for (const slot of LAYER_SLOTS) pool[slot].sort((a, b) => a.entryId.localeCompare(b.entryId));
  return pool;
}

export function isBoxOnFireAvailable(pool) {
  return LAYER_SLOTS.every((slot) => (pool?.[slot]?.length || 0) >= MIN_LAYERS_FOR_LAUNCH[slot]);
}

export const BOX_ON_FIRE_POOL = buildLayerPool(MASHUP_LAYER_MANIFESTS);
export const BOX_ON_FIRE_AVAILABLE = isBoxOnFireAvailable(BOX_ON_FIRE_POOL);

export function selectBoxOnFirePool(adultMode = false) {
  if (!adultMode) return BOX_ON_FIRE_POOL;
  return buildLayerPool(MASHUP_LAYER_MANIFESTS, { adultMode: true });
}
