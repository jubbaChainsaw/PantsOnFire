export const BLOCK_GAMES = 2;
export const UNSEEN_WEIGHT = 3;
export const SEEN_WEIGHT = 1;

export function isPromptBlocked(lastSeenGameIndex, currentGameIndex, blockGames = BLOCK_GAMES) {
  if (!Number.isFinite(lastSeenGameIndex) || !Number.isFinite(currentGameIndex)) return false;
  return currentGameIndex - lastSeenGameIndex < blockGames;
}

function seenRecord(history, id) {
  if (!history || typeof history !== 'object') return null;
  const record = history[id];
  if (!record || typeof record !== 'object') return null;
  const gameIndex = Number(record.gameIndex);
  if (!Number.isFinite(gameIndex)) return null;
  return { gameIndex, seenAt: Number(record.seenAt) || 0 };
}

function oldestItem(pool, history) {
  let best = pool[0];
  let bestRecord = seenRecord(history, best?.id) || { gameIndex: Number.POSITIVE_INFINITY, seenAt: Number.POSITIVE_INFINITY };
  for (const item of pool) {
    const record = seenRecord(history, item.id) || { gameIndex: Number.POSITIVE_INFINITY, seenAt: Number.POSITIVE_INFINITY };
    if (
      record.gameIndex < bestRecord.gameIndex
      || (record.gameIndex === bestRecord.gameIndex && record.seenAt < bestRecord.seenAt)
      || (record.gameIndex === bestRecord.gameIndex && record.seenAt === bestRecord.seenAt && String(item.id) < String(best.id))
    ) {
      best = item;
      bestRecord = record;
    }
  }
  return best;
}

export function pickPrompt({
  pool,
  history = {},
  currentGameIndex,
  rng = Math.random,
  blockGames = BLOCK_GAMES,
  unseenWeight = UNSEEN_WEIGHT,
  seenWeight = SEEN_WEIGHT,
} = {}) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const eligible = pool.filter((item) => {
    const record = seenRecord(history, item?.id);
    if (!record) return true;
    return !isPromptBlocked(record.gameIndex, currentGameIndex, blockGames);
  });
  if (!eligible.length) return oldestItem(pool, history);

  let total = 0;
  const weighted = eligible.map((item) => {
    const weight = seenRecord(history, item.id) ? seenWeight : unseenWeight;
    total += weight;
    return { item, weight };
  });
  const sample = typeof rng === 'function' ? Number(rng()) : 0;
  let ticket = (Number.isFinite(sample) ? Math.min(Math.max(sample, 0), 0.999999999999) : 0) * total;
  for (const entry of weighted) {
    ticket -= entry.weight;
    if (ticket < 0) return entry.item;
  }
  return weighted[weighted.length - 1].item;
}