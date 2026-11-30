import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOX_ON_FIRE_NAME, EMPTY_BOX_PROMPT, REVEAL_MIN_DWELL_MS,
  getBoxRevealCopy, getDeclareHintText, getBoxInstructionLines,
} from '../../../src/rounds/boxOnFire/boxOnFireCopy.js';

const truthBox = { empty: false, caption: 'A goose floating in a bathtub, at the beach.' };
const liarBox = { empty: true };

test('name and dwell constants match the approved spec', () => {
  assert.equal(BOX_ON_FIRE_NAME, 'Liar Liar, Box on Fire');
  assert.equal(REVEAL_MIN_DWELL_MS, 6000);
});

test('truth-teller and liar get identical button labels (parity)', () => {
  for (const options of [
    { onlineMode: false, isLast: false, nextPlayerName: 'Sam' },
    { onlineMode: false, isLast: true, nextPlayerName: '' },
    { onlineMode: true, isLast: false, nextPlayerName: '' },
  ]) {
    const t = getBoxRevealCopy({ box: truthBox, ...options });
    const l = getBoxRevealCopy({ box: liarBox, ...options });
    assert.equal(t.openLabel, l.openLabel);
    assert.equal(t.closeLabel, l.closeLabel);
  }
  assert.equal(getBoxRevealCopy({ box: truthBox }).bodyText, truthBox.caption);
  assert.equal(getBoxRevealCopy({ box: liarBox }).bodyText, EMPTY_BOX_PROMPT);
  assert.equal(getBoxRevealCopy({ box: null }).bodyText, '');
});

test('hint text never states an exact liar count in big lobbies', () => {
  assert.match(getDeclareHintText('maybe-two'), /might be more than one empty box/);
  assert.doesNotMatch(getDeclareHintText('maybe-two'), /\b2 liars\b|two liars/i);
  assert.equal(getBoxInstructionLines('one').length, 3);
  assert.equal(getBoxInstructionLines('maybe-two').length, 4);
});
