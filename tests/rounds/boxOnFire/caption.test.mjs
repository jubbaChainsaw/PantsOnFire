import test from 'node:test';
import assert from 'node:assert/strict';
import { articleFor, buildBoxTruth, buildBoxCaption } from '../../../src/rounds/boxOnFire/mashupCaption.js';

const custard = { noun: 'bowl of custard', article: 'a', relation: 'standing in' };
const teacup = { noun: 'teacup', article: 'a', relation: 'sitting in' };
const bathtub = { noun: 'bathtub', article: 'a', relation: 'floating in' };

test('articleFor picks an before vowels', () => {
  assert.equal(articleFor('orange'), 'an');
  assert.equal(articleFor('purple'), 'a');
});

test('spec example caption with tint and headwear', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'dinosaur', article: 'a' }, container: custard,
    headwear: { noun: 'top hat', article: 'a' }, held: null,
    background: { scenePhrase: 'on the Moon' }, tint: { id: 'purple', label: 'purple' },
  });
  assert.equal(truth.subject, 'a purple dinosaur');
  assert.equal(buildBoxCaption(truth), 'A purple dinosaur standing in a bowl of custard, wearing a top hat, on the Moon.');
});

test('both extras join with and; manifest article an is kept', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'octopus', article: 'an' }, container: teacup,
    headwear: { noun: 'crown', article: 'a' }, held: { noun: 'trumpet', article: 'a' },
    background: { scenePhrase: 'in a car park' }, tint: null,
  });
  assert.equal(buildBoxCaption(truth), 'An octopus sitting in a teacup, wearing a crown and holding a trumpet, in a car park.');
});

test('plural headwear and props are worn and held without an article', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'raccoon', article: 'a' },
    container: teacup,
    headwear: { noun: 'sunglasses', article: 'a' },
    held: { noun: 'headphones', article: 'a' },
    background: { scenePhrase: 'on a neon stage' },
    tint: null,
  });
  assert.equal(truth.headwear, 'sunglasses');
  assert.equal(truth.held, 'headphones');
  assert.equal(
    buildBoxCaption(truth),
    'A raccoon sitting in a teacup, wearing sunglasses and holding headphones, on a neon stage.',
  );
  for (const noun of ['goggles', 'eyeglasses']) {
    const plural = buildBoxTruth({
      subject: { noun: 'robot', article: 'a' },
      container: teacup,
      headwear: { noun, article: 'a' },
      held: null,
      background: { scenePhrase: 'at desert dusk' },
      tint: null,
    });
    assert.equal(plural.headwear, noun, noun);
    assert.equal(buildBoxCaption(plural).includes(`a ${noun}`), false, noun);
    assert.equal(buildBoxCaption(plural).includes(`wearing ${noun}`), true, noun);
  }
});

test('held only and no extras', () => {
  const heldOnly = buildBoxTruth({
    subject: { noun: 'goose', article: 'a' }, container: bathtub, headwear: null,
    held: { noun: 'baguette', article: 'a' }, background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(heldOnly), 'A goose floating in a bathtub, holding a baguette, at the beach.');
  const none = buildBoxTruth({
    subject: { noun: 'goose', article: 'a' }, container: bathtub, headwear: null, held: null,
    background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(none), 'A goose floating in a bathtub, at the beach.');
});
