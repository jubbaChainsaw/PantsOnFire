import { createSeededRng } from './seededRng.js';
import { isBoxOnFireAvailable } from './layerPool.js';
import { generateBoxes } from './mashupGenerator.js';
import { pickBoxLiarCount, assignBoxLiars, makeDeclareOrder, getLiarCountHint } from './pickBoxLiarCount.js';
import { makeBoxRoundKey, collectBoxLayerHistoryIds } from './layerHistoryIds.js';
import { BOX_ON_FIRE_ID, BOX_ON_FIRE_NAME, BOX_ON_FIRE_TAGLINE, EMPTY_BOX_PROMPT } from './boxOnFireCopy.js';

export const BOX_ON_FIRE_MIN_PLAYERS = 3;

export function buildBoxOnFireRound({
  players = [], roundNumber = 1, seed, pool, history = {}, currentGameIndex = 1, hostLiarCount = 1,
}) {
  const playerIds = players.map((player) => player.id);
  if (playerIds.length < BOX_ON_FIRE_MIN_PLAYERS || !isBoxOnFireAvailable(pool)) return null;
  const boxSeed = Number(seed) >>> 0;
  const rng = createSeededRng(boxSeed);
  const liarCount = pickBoxLiarCount({ playerCount: playerIds.length, hostLiarCount, rng });
  const imposterIds = assignBoxLiars({ playerIds, liarCount, rng });
  const boxesByPlayerId = generateBoxes({ layers: pool, playerIds, liarIds: imposterIds, history, currentGameIndex, rng });
  const declareOrder = makeDeclareOrder({ playerIds, rng });
  return {
    roundNumber,
    roundTypeId: BOX_ON_FIRE_ID,
    roundTypeName: BOX_ON_FIRE_NAME,
    roundTypeTagline: BOX_ON_FIRE_TAGLINE,
    categoryId: 'global',
    categoryLabel: BOX_ON_FIRE_NAME,
    categoryEmoji: '📦',
    promptKey: makeBoxRoundKey(Object.values(boxesByPlayerId)),
    hint: 'Mystery box',
    commonPrompt: null,
    imposterPrompt: null,
    aiPrompt: null,
    mediaPreviewLabel: null,
    mediaPackId: null,
    isAdultPrompt: false,
    bannedWords: [],
    mode: 'classic',
    imposterIds,
    boxSeed,
    boxesByPlayerId,
    declareOrder,
    liarCountHint: getLiarCountHint({ playerCount: playerIds.length, hostLiarCount }),
    layerHistoryIds: collectBoxLayerHistoryIds(boxesByPlayerId),
    mediaByPlayerId: {},
    promptsByPlayerId: Object.fromEntries(playerIds.map((id) => [
      id, boxesByPlayerId[id].empty ? EMPTY_BOX_PROMPT : boxesByPlayerId[id].caption,
    ])),
  };
}
