import { getIanPosterThemeIntroClip } from './ianPosterClips.js';
import { toCanonicalThemeName } from './themeAliases.js';

export function normalizeThemeSelection(themeName, themeOptions = []) {
  const requested = String(themeName || 'Default').trim() || 'Default';
  const hasOwnIntro = Boolean(getIanPosterThemeIntroClip(requested));
  if (!themeOptions.length) {
    return hasOwnIntro ? requested : toCanonicalThemeName(requested);
  }
  const optionByName = new Map(themeOptions.map((option) => [option.name, option]));
  const direct = optionByName.get(requested);
  if (direct && direct.isUnlocked !== false && hasOwnIntro) return requested;
  const canonicalTheme = toCanonicalThemeName(requested);
  const canonicalOption = optionByName.get(canonicalTheme);
  if (canonicalOption?.isUnlocked !== false) return canonicalTheme;
  const defaultOption = optionByName.get('Default');
  if (defaultOption?.isUnlocked !== false) return 'Default';
  const fallback = themeOptions.find((option) => option.isUnlocked !== false);
  return fallback?.name || 'Default';
}
