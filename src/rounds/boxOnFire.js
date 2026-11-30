export const BOX_ON_FIRE_ROUND_ID = 'boxonfire';
export const BOX_ON_FIRE_NAME = 'Liar Liar, Box on Fire';
export const BOX_ON_FIRE_TAGLINE = 'Same box for the room. An empty box means invent.';
export const BOX_LAYER_COUNT = 3;
export const TWO_LIAR_CHANCE = 0.4;
export const MIN_BOX_PLAYERS = 3;

function shuffleWith(items, random) {
  const clone = [...items];
  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Number(random()) * (index + 1));
    const safeIndex = Number.isFinite(swapIndex)
      ? Math.max(0, Math.min(index, swapIndex))
      : 0;
    [clone[index], clone[safeIndex]] = [clone[safeIndex], clone[index]];
  }
  return clone;
}

export function isRealBoxLayer(layer) {
  if (!layer || typeof layer !== 'object') return false;
  if (layer.devOnly === true) return false;
  return Boolean(String(layer.id || '').trim() && String(layer.text || '').trim());
}

export function realBoxLayers(layers = []) {
  return (Array.isArray(layers) ? layers : []).filter(isRealBoxLayer);
}

export function isBoxOnFireSelectable(layers = []) {
  return realBoxLayers(layers).length >= BOX_LAYER_COUNT;
}

export function isBoxOnFirePlayable(layers = [], { allowDev = false } = {}) {
  if (isBoxOnFireSelectable(layers)) return true;
  if (!allowDev) return false;
  const usable = (Array.isArray(layers) ? layers : []).filter((layer) => {
    return Boolean(String(layer?.id || '').trim() && String(layer?.text || '').trim());
  });
  return usable.length >= BOX_LAYER_COUNT;
}

export function rollBoxOnFireLiarCount(playerCount, random = Math.random) {
  const count = Math.floor(Number(playerCount) || 0);
  if (count < MIN_BOX_PLAYERS) return 0;
  if (count <= 6) return 1;
  return Number(random()) < TWO_LIAR_CHANCE ? 2 : 1;
}

export function mashBoxLayers(layers = [], random = Math.random) {
  const pool = (Array.isArray(layers) ? layers : []).filter((layer) => {
    return Boolean(String(layer?.id || '').trim() && String(layer?.text || '').trim());
  });
  if (pool.length < BOX_LAYER_COUNT) return null;
  const picked = shuffleWith(pool, random).slice(0, BOX_LAYER_COUNT);
  return {
    layerIds: picked.map((layer) => String(layer.id).trim()),
    text: picked.map((layer) => String(layer.text).trim()).join(' + '),
  };
}

export function buildBoxOnFireRound({
  players = [],
  roundNumber = 1,
  layers = [],
  random = Math.random,
} = {}) {
  const roster = (Array.isArray(players) ? players : []).filter((player) => player?.id);
  if (roster.length < MIN_BOX_PLAYERS) return null;
  const liarCount = rollBoxOnFireLiarCount(roster.length, random);
  if (liarCount < 1) return null;
  const mash = mashBoxLayers(layers, random);
  if (!mash) return null;
  const dealToken = Math.floor(Math.abs(Number(random()) || 0) * 36 ** 8)
    .toString(36)
    .padStart(4, '0');
  const liarIds = shuffleWith(roster, random)
    .slice(0, Math.min(liarCount, roster.length - 1))
    .map((player) => player.id);
  const promptsByPlayerId = Object.fromEntries(
    roster.map((player) => [
      player.id,
      liarIds.includes(player.id) ? '' : mash.text,
    ]),
  );
  return {
    roundNumber,
    roundTypeId: BOX_ON_FIRE_ROUND_ID,
    roundTypeName: BOX_ON_FIRE_NAME,
    roundTypeTagline: BOX_ON_FIRE_TAGLINE,
    categoryId: 'global',
    categoryLabel: BOX_ON_FIRE_NAME,
    categoryEmoji: '📦',
    promptKey: `${BOX_ON_FIRE_ROUND_ID}:${dealToken}`,
    hint: 'Say what is in the box. Keep it vague.',
    commonPrompt: mash.text,
    imposterPrompt: '',
    aiPrompt: null,
    mediaPreviewLabel: null,
    mediaPackId: null,
    isAdultPrompt: false,
    bannedWords: [],
    mode: 'classic',
    imposterIds: liarIds,
    chooserId: roster[0].id,
    leaderId: roster[0].id,
    grillData: {
      questionsPerPlayer: 0,
      micEnabled: false,
      ttsEnabled: false,
      transcript: [],
      askedCounts: {},
    },
    mediaByPlayerId: {},
    promptsByPlayerId,
  };
}

export function lockSingleVote(votesByPlayerId, voterId, targetId) {
  const source = votesByPlayerId && typeof votesByPlayerId === 'object'
    ? votesByPlayerId
    : {};
  if (source[voterId]) {
    return { ok: false, error: 'vote-already-cast', votes: source };
  }
  return {
    ok: true,
    votes: { ...source, [voterId]: targetId },
  };
}
