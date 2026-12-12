import { PICTURE_DLC_MANIFESTS } from './generatedPictureDlcManifests.js';
export { PICTURE_DLC_MANIFESTS };

function toMediaSrc(basePath, mediaFile) {
  if (!basePath || !mediaFile) return null;
  return `${basePath.replace(/\/+$/, '')}/${String(mediaFile).replace(/^\/+/, '')}`;
}

export function manifestRoundType(manifest) {
  return String(manifest?.roundType || 'picture').trim() || 'picture';
}

export function isPairsGraphicManifest(manifest) {
  return manifestRoundType(manifest) === 'pairs';
}

export function isPicturePromptManifest(manifest) {
  return !isPairsGraphicManifest(manifest);
}

export function isValidPictureDlcEntry(entry) {
  return Boolean(
    entry &&
    typeof entry === 'object' &&
    entry.entryId &&
    entry.main &&
    entry.imposter &&
    entry.mainMediaFile &&
    entry.imposterMediaFile
  );
}

function warnInvalidPictureEntry(manifest, entry, index) {
  const label = manifest?.id || 'unknown-pack';
  const entryId = entry?.entryId || `#${index + 1}`;
  console.warn(`[picture-dlc] dropping invalid entry ${entryId} from ${label}`);
}

export function buildPictureRoundsFromManifest(manifest) {
  if (!manifest || !Array.isArray(manifest.entries)) return [];
  return manifest.entries.flatMap((entry, index) => {
    if (!isValidPictureDlcEntry(entry)) {
      warnInvalidPictureEntry(manifest, entry, index);
      return [];
    }
    return [{
      entryId: entry.entryId || `${manifest.id}-${index + 1}`,
      hint: entry.hint || `Picture Prompt • ${entry.groupName || manifest.label} ${index + 1}`,
      main: entry.main,
      imposter: entry.imposter,
      picturePackId: manifest.id,
      previewLabel: entry.previewLabel || `Graphic pack clue from ${manifest.label}.`,
      mainImageSrc: toMediaSrc(manifest.basePath, entry.mainMediaFile),
      imposterImageSrc: toMediaSrc(manifest.basePath, entry.imposterMediaFile),
      ...(entry.adultOnly ? { adultOnly: true } : {}),
    }];
  });
}

export function getValidatedPictureDlcManifests() {
  return PICTURE_DLC_MANIFESTS.filter((manifest) => validatePictureDlcManifest(manifest));
}

export function buildAllPictureDlcRounds() {
  return getValidatedPictureDlcManifests()
    .filter(isPicturePromptManifest)
    .flatMap((manifest) => buildPictureRoundsFromManifest(manifest));
}

export function buildAllPairsDlcRounds() {
  return getValidatedPictureDlcManifests()
    .filter(isPairsGraphicManifest)
    .flatMap((manifest) => buildPictureRoundsFromManifest(manifest));
}

export function validatePictureDlcManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') return false;
  if (!manifest.id || !manifest.category || !manifest.basePath || !manifest.label) return false;
  if (manifest.category !== 'picture') return false;
  if (!Array.isArray(manifest.entries) || manifest.entries.length === 0) return false;
  const validCount = manifest.entries.filter((entry) => isValidPictureDlcEntry(entry)).length;
  if (validCount !== manifest.entries.length) {
    console.warn(
      `[picture-dlc] ${manifest.id} kept ${validCount} of ${manifest.entries.length} entries`,
    );
  }
  return validCount > 0;
}
