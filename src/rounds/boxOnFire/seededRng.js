export function createSeededRng(seed) {
  let state = Number(seed) >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngInt(rng, maxExclusive) {
  const max = Math.floor(Number(maxExclusive));
  if (!Number.isFinite(max) || max <= 0) return 0;
  return Math.min(max - 1, Math.floor(rng() * max));
}

export function rngChance(rng, probability) {
  return rng() < probability;
}

export function rngShuffle(rng, items = []) {
  const clone = [...items];
  for (let i = clone.length - 1; i > 0; i -= 1) {
    const j = rngInt(rng, i + 1);
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone;
}

export function makeClientRoundSeed(cryptoImpl = globalThis.crypto) {
  if (cryptoImpl && typeof cryptoImpl.getRandomValues === 'function') {
    const out = new Uint32Array(1);
    cryptoImpl.getRandomValues(out);
    return out[0] >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
