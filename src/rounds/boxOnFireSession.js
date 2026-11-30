import { BOX_ON_FIRE_LAYERS } from './boxOnFireLayers.js';
import {
  isBoxOnFirePlayable,
  isBoxOnFireSelectable,
  realBoxLayers,
} from './boxOnFire.js';

let devPreviewArmed = false;
let devLayers = [];

export function resetBoxOnFireSessionForTests() {
  devPreviewArmed = false;
  devLayers = [];
}

export function armBoxOnFireDevPreview() {
  devPreviewArmed = true;
}

export function noteBoxOnFireDevLayers(layers) {
  devLayers = Array.isArray(layers) ? layers : [];
}

export function isBoxOnFireSessionOffered() {
  if (isBoxOnFireSelectable(BOX_ON_FIRE_LAYERS)) return true;
  if (!devPreviewArmed) return false;
  return isBoxOnFirePlayable(devLayers, { allowDev: true });
}

export function getBoxOnFirePlayLayers() {
  if (isBoxOnFireSelectable(BOX_ON_FIRE_LAYERS)) return realBoxLayers(BOX_ON_FIRE_LAYERS);
  if (!devPreviewArmed) return [];
  return devLayers.filter((layer) => {
    return Boolean(String(layer?.id || '').trim() && String(layer?.text || '').trim());
  });
}
