import { pickPrompt } from '../../prompts/promptPicker.js';
import { rngChance, rngInt } from './seededRng.js';
import { buildBoxTruth, buildBoxCaption } from './mashupCaption.js';

export const TINTS = Object.freeze([
  { id: 'purple', label: 'purple', filter: 'hue-rotate(260deg) saturate(1.4)' },
  { id: 'golden', label: 'golden', filter: 'sepia(1) saturate(3) hue-rotate(5deg) brightness(1.05)' },
  { id: 'neon-green', label: 'neon green', filter: 'hue-rotate(90deg) saturate(2.2) brightness(1.1)' },
  { id: 'pink', label: 'pink', filter: 'hue-rotate(300deg) saturate(1.6) brightness(1.08)' },
  { id: 'blue', label: 'blue', filter: 'hue-rotate(190deg) saturate(1.5)' },
  { id: 'silver', label: 'silver', filter: 'grayscale(1) brightness(1.25) contrast(1.1)' },
]);
export const EXTRA_CHANCE = 0.7;
export const TINT_CHANCE = 0.35;
export const COMBO_SLOTS = Object.freeze(['background', 'container', 'subject', 'headwear', 'held']);

export function layersClash(a, b) {
  if (!a || !b) return false;
  const aTags = a.tags || [];
  const bTags = b.tags || [];
  return (a.incompatibleTags || []).some((tag) => bTags.includes(tag))
    || (b.incompatibleTags || []).some((tag) => aTags.includes(tag));
}

export function containerFits(container, subject) {
  return Boolean(container && subject && (container.holds || []).includes(subject.sizeClass));
}

function clashesWithAny(layer, others) {
  return others.some((other) => layersClash(layer, other));
}

export function comboHasClash(combo) {
  const layers = COMBO_SLOTS.map((slot) => combo[slot]).filter(Boolean);
  for (let i = 0; i < layers.length; i += 1) {
    for (let j = i + 1; j < layers.length; j += 1) {
      if (layersClash(layers[i], layers[j])) return true;
    }
  }
  return false;
}

export function absurdityScore(combo) {
  let score = (combo.headwear ? 1 : 0) + (combo.held ? 1 : 0) + (combo.tint ? 1 : 0);
  for (const slot of ['subject', 'container', 'background']) {
    if (combo[slot] && Number(combo[slot].normality) <= 1) score += 1;
  }
  return score;
}

export function sharedLayerCount(a, b) {
  return COMBO_SLOTS.filter((slot) => a?.[slot] && b?.[slot] && a[slot].entryId === b[slot].entryId).length;
}

export function composeBox({ pool, rng, history = {}, currentGameIndex = 1, usedSubjectIds = new Set() }) {
  const pick = (candidates, fallback) => pickPrompt({
    pool: candidates.length ? candidates : fallback, history, currentGameIndex, rng,
  });
  const subject = pick(pool.subject.filter((s) => !usedSubjectIds.has(s.entryId)), pool.subject);
  const fitting = pool.container.filter((c) => containerFits(c, subject));
  const container = pick(fitting.filter((c) => !layersClash(c, subject)), fitting.length ? fitting : pool.container);
  const background = pick(pool.background.filter((b) => !clashesWithAny(b, [subject, container])), pool.background);
  let wantHeadwear = rngChance(rng, EXTRA_CHANCE) && pool.headwear.length > 0;
  let wantHeld = rngChance(rng, EXTRA_CHANCE) && pool.held.length > 0;
  if (!wantHeadwear && !wantHeld) {
    if (pool.headwear.length && (rngChance(rng, 0.5) || !pool.held.length)) wantHeadwear = true;
    else wantHeld = true;
  }
  const base = [subject, container, background];
  const headwear = wantHeadwear ? pick(pool.headwear.filter((h) => !clashesWithAny(h, base)), pool.headwear) : null;
  const held = wantHeld
    ? pick(pool.held.filter((h) => !clashesWithAny(h, headwear ? [...base, headwear] : base)), pool.held)
    : null;
  const tint = subject.tintable && rngChance(rng, TINT_CHANCE) ? TINTS[rngInt(rng, TINTS.length)] : null;
  return { background, container, subject, headwear, held, tint };
}

function renderLayer(layer) {
  if (!layer) return null;
  const { entryId, src, frontSrc = null, width, height, anchors, seat, grip, scale, heightFrac, widthFrac } = layer;
  return JSON.parse(JSON.stringify({ entryId, src, frontSrc, width, height, anchors, seat, grip, scale, heightFrac, widthFrac }));
}

export function toBox(combo) {
  const truth = buildBoxTruth(combo);
  const caption = buildBoxCaption(truth);
  return {
    empty: false,
    layers: Object.fromEntries(COMBO_SLOTS.map((slot) => [slot, combo[slot]?.entryId ?? null])),
    tint: combo.tint?.id ?? null,
    truth,
    caption,
    altText: caption,
    layerHistoryIds: COMBO_SLOTS.map((slot) => combo[slot]).filter(Boolean).map((layer) => layer.historyId),
    render: {
      ...Object.fromEntries(COMBO_SLOTS.map((slot) => [slot, renderLayer(combo[slot])])),
      tintFilter: combo.tint?.filter ?? null,
    },
  };
}

export const MAX_COMBO_ATTEMPTS = 50;
export const ABSURDITY_FLOOR = 2;
export const ABSURDITY_STRICT_ATTEMPTS = 40;
export const MAX_SHARED_LAYERS = 1;

function assertPool(pool) {
  for (const slot of ['background', 'container', 'subject']) {
    if (!pool?.[slot]?.length) throw new Error(`box-on-fire: layer pool has no ${slot} layers`);
  }
  if (!pool.headwear?.length && !pool.held?.length) throw new Error('box-on-fire: layer pool has no headwear or held layers');
}

export function scanFallbackCombo({ pool, usedSubjectIds = new Set(), priorCombos = [] }) {
  const fresh = pool.subject.filter((s) => !usedSubjectIds.has(s.entryId));
  const subjects = fresh.length ? fresh : pool.subject;
  const extras = [
    ...pool.headwear.map((headwear) => ({ headwear, held: null })),
    ...pool.held.map((held) => ({ headwear: null, held })),
  ];
  let loose = null;
  for (const subject of subjects) {
    for (const container of pool.container.filter((c) => containerFits(c, subject) && !layersClash(c, subject))) {
      for (const background of pool.background) {
        if (clashesWithAny(background, [subject, container])) continue;
        for (const extra of extras) {
          const combo = { background, container, subject, ...extra, tint: null };
          if (comboHasClash(combo)) continue;
          if (!loose) loose = combo;
          if (priorCombos.every((prior) => sharedLayerCount(prior, combo) <= MAX_SHARED_LAYERS)) return combo;
        }
      }
    }
  }
  if (loose) return loose;
  return {
    background: pool.background[0], container: pool.container[0], subject: subjects[0],
    headwear: pool.headwear[0] || null, held: pool.headwear[0] ? null : pool.held[0] || null, tint: null,
  };
}

export function generateBoxes({ layers, playerIds = [], liarIds = [], history = {}, currentGameIndex = 1, rng }) {
  assertPool(layers);
  const liarSet = new Set(liarIds);
  const working = { ...history };
  const usedSubjectIds = new Set();
  const combos = [];
  const boxesByPlayerId = {};
  let seq = 0;
  for (const playerId of playerIds) {
    if (liarSet.has(playerId)) {
      boxesByPlayerId[playerId] = { empty: true };
      continue;
    }
    let chosen = null;
    for (let attempt = 0; attempt < MAX_COMBO_ATTEMPTS && !chosen; attempt += 1) {
      const combo = composeBox({ pool: layers, rng, history: working, currentGameIndex, usedSubjectIds });
      if (usedSubjectIds.has(combo.subject.entryId)) continue;
      if (comboHasClash(combo)) continue;
      if (combos.some((prior) => sharedLayerCount(prior, combo) > MAX_SHARED_LAYERS)) continue;
      if (attempt < ABSURDITY_STRICT_ATTEMPTS && absurdityScore(combo) < ABSURDITY_FLOOR) continue;
      chosen = combo;
    }
    if (!chosen) chosen = scanFallbackCombo({ pool: layers, usedSubjectIds, priorCombos: combos });
    combos.push(chosen);
    usedSubjectIds.add(chosen.subject.entryId);
    for (const slot of COMBO_SLOTS) {
      if (!chosen[slot]) continue;
      seq += 1;
      working[chosen[slot].historyId] = { gameIndex: currentGameIndex, seenAt: seq };
    }
    boxesByPlayerId[playerId] = toBox(chosen);
  }
  return boxesByPlayerId;
}
