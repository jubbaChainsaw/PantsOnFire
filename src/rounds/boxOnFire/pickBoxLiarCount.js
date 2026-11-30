import { rngChance, rngShuffle } from './seededRng.js';

export const TWO_LIAR_MIN_PLAYERS = 7;
export const TWO_LIAR_CHANCE = 0.4;

const hostCount = (value) => Math.max(1, Math.floor(Number(value) || 1));

export function maxLiarsFor(playerCount) {
  return Math.max(1, Math.floor(Number(playerCount) / 2));
}

export function pickBoxLiarCount({ playerCount, hostLiarCount = 1, rng }) {
  const max = maxLiarsFor(playerCount);
  const host = hostCount(hostLiarCount);
  if (host >= 2) return Math.min(host, max);
  if (playerCount >= TWO_LIAR_MIN_PLAYERS && rngChance(rng, TWO_LIAR_CHANCE)) return Math.min(2, max);
  return 1;
}

export function getLiarCountHint({ playerCount, hostLiarCount = 1 }) {
  if (hostCount(hostLiarCount) >= 2) return 'host-set';
  return playerCount >= TWO_LIAR_MIN_PLAYERS ? 'maybe-two' : 'one';
}

export function assignBoxLiars({ playerIds, liarCount, rng }) {
  return rngShuffle(rng, playerIds).slice(0, liarCount);
}

export function makeDeclareOrder({ playerIds, rng }) {
  return rngShuffle(rng, playerIds);
}
