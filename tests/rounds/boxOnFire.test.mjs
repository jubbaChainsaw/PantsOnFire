import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOX_LAYER_COUNT,
  BOX_ON_FIRE_NAME,
  BOX_ON_FIRE_ROUND_ID,
  TWO_LIAR_CHANCE,
  buildBoxOnFireRound,
  isBoxOnFirePlayable,
  isBoxOnFireSelectable,
  lockSingleVote,
  rollBoxOnFireLiarCount,
} from '../../src/rounds/boxOnFire.js';
import { BOX_ON_FIRE_LAYERS } from '../../src/rounds/boxOnFireLayers.js';
import { DEV_BOX_ON_FIRE_LAYERS } from '../../src/rounds/boxOnFireDevLayers.js';
import {
  armBoxOnFireDevPreview,
  getBoxOnFirePlayLayers,
  isBoxOnFireSessionOffered,
  noteBoxOnFireDevLayers,
  resetBoxOnFireSessionForTests,
} from '../../src/rounds/boxOnFireSession.js';

const LAYERS = [
  { id: 'duck', text: 'a squeaky rubber duck' },
  { id: 'library', text: 'a library stamp' },
  { id: 'power', text: 'a power cut' },
  { id: 'kettle', text: 'confetti in the kettle' },
];

function players(count) {
  return Array.from({ length: count }, (_, index) => ({ id: `p${index}` }));
}

test('the shipped layer bank is empty so the round is not selectable', () => {
  assert.equal(BOX_LAYER_COUNT, 3);
  assert.equal(TWO_LIAR_CHANCE, 0.4);
  assert.deepEqual([...BOX_ON_FIRE_LAYERS], []);
  assert.equal(isBoxOnFireSelectable(BOX_ON_FIRE_LAYERS), false);
  assert.equal(isBoxOnFirePlayable(BOX_ON_FIRE_LAYERS, { allowDev: true }), false);
});

test('dev fixtures cannot unlock the round unless a dev preview explicitly allows them', () => {
  assert.ok(DEV_BOX_ON_FIRE_LAYERS.length >= BOX_LAYER_COUNT);
  assert.ok(DEV_BOX_ON_FIRE_LAYERS.every((layer) => layer.devOnly === true));
  assert.equal(isBoxOnFireSelectable(DEV_BOX_ON_FIRE_LAYERS), false);
  assert.equal(isBoxOnFirePlayable(DEV_BOX_ON_FIRE_LAYERS), false);
  assert.equal(isBoxOnFirePlayable(DEV_BOX_ON_FIRE_LAYERS, { allowDev: true }), true);
  assert.ok(
    DEV_BOX_ON_FIRE_LAYERS.some((layer) => layer.id === 'pof-dev-box-layer-anchor'),
  );
});

test('three real layers make the round selectable and two do not', () => {
  assert.equal(isBoxOnFireSelectable(LAYERS.slice(0, 2)), false);
  assert.equal(isBoxOnFireSelectable(LAYERS.slice(0, 3)), true);
  assert.equal(isBoxOnFireSelectable([
    ...LAYERS.slice(0, 3),
    { id: 'skip', text: 'not real', devOnly: true },
  ]), true);
});

test('liar count is 1 from 3 to 6 players and a secret 40 percent chance of 2 from 7 to 12', () => {
  for (const count of [3, 4, 5, 6]) {
    assert.equal(rollBoxOnFireLiarCount(count, () => 0), 1);
    assert.equal(rollBoxOnFireLiarCount(count, () => 0.99), 1);
  }
  for (const count of [7, 8, 12]) {
    assert.equal(rollBoxOnFireLiarCount(count, () => 0), 2);
    assert.equal(rollBoxOnFireLiarCount(count, () => 0.3999), 2);
    assert.equal(rollBoxOnFireLiarCount(count, () => 0.4), 1);
    assert.equal(rollBoxOnFireLiarCount(count, () => 0.99), 1);
  }
  assert.equal(rollBoxOnFireLiarCount(2, () => 0), 0);
  assert.equal(rollBoxOnFireLiarCount(1, () => 0), 0);
});

test('truth players share one mashup and every liar gets an empty box', () => {
  const round = buildBoxOnFireRound({
    players: players(8),
    roundNumber: 2,
    layers: LAYERS,
    random: () => 0,
  });
  assert.ok(round);
  assert.equal(round.roundTypeId, BOX_ON_FIRE_ROUND_ID);
  assert.equal(round.roundTypeName, BOX_ON_FIRE_NAME);
  assert.equal(round.imposterIds.length, 2);
  assert.equal(Object.hasOwn(round, 'liarCount'), false);
  assert.equal(round.imposterPrompt, '');
  const parts = round.commonPrompt.split(' + ');
  assert.equal(parts.length, BOX_LAYER_COUNT);
  const known = new Set(LAYERS.map((layer) => layer.text));
  for (const part of parts) assert.equal(known.has(part), true);
  for (const player of players(8)) {
    const prompt = round.promptsByPlayerId[player.id];
    if (round.imposterIds.includes(player.id)) {
      assert.equal(prompt, '');
    } else {
      assert.equal(prompt, round.commonPrompt);
    }
  }
  assert.equal(round.commonPrompt.includes('liar'), false);
  assert.match(round.promptKey, /^boxonfire:/);
  for (const layer of LAYERS) {
    assert.equal(round.promptKey.includes(layer.id), false);
    assert.equal(round.promptKey.includes(layer.text), false);
  }
});

test('a 4 player room has exactly one liar even when the roll is forced low', () => {
  const round = buildBoxOnFireRound({
    players: players(4),
    layers: LAYERS,
    random: () => 0,
  });
  assert.equal(round.imposterIds.length, 1);
});

test('the builder refuses a short roster or a short layer bank', () => {
  assert.equal(buildBoxOnFireRound({
    players: players(2),
    layers: LAYERS,
    random: () => 0,
  }), null);
  assert.equal(buildBoxOnFireRound({
    players: players(4),
    layers: LAYERS.slice(0, 2),
    random: () => 0,
  }), null);
});

test('each player gets one vote and a second vote is rejected', () => {
  const first = lockSingleVote({}, 'p0', 'p1');
  assert.equal(first.ok, true);
  assert.equal(first.votes.p0, 'p1');
  const second = lockSingleVote(first.votes, 'p0', 'p2');
  assert.equal(second.ok, false);
  assert.equal(second.error, 'vote-already-cast');
  assert.equal(second.votes.p0, 'p1');
  const other = lockSingleVote(first.votes, 'p2', 'p0');
  assert.equal(other.ok, true);
  assert.equal(other.votes.p2, 'p0');
});

test('dev layers stay hidden until the dev preview is armed, then the session offers them', () => {
  resetBoxOnFireSessionForTests();
  assert.equal(isBoxOnFireSessionOffered(), false);
  assert.deepEqual(getBoxOnFirePlayLayers(), []);
  noteBoxOnFireDevLayers(DEV_BOX_ON_FIRE_LAYERS);
  assert.equal(isBoxOnFireSessionOffered(), false);
  armBoxOnFireDevPreview();
  assert.equal(isBoxOnFireSessionOffered(), true);
  assert.ok(getBoxOnFirePlayLayers().length >= BOX_LAYER_COUNT);
  resetBoxOnFireSessionForTests();
  assert.equal(isBoxOnFireSessionOffered(), false);
});
