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

test('a tinted subject is captioned without the colour and without the backdrop', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'dinosaur', article: 'a' }, container: custard,
    headwear: { noun: 'top hat', article: 'a' }, held: null,
    background: { scenePhrase: 'on the Moon' }, tint: { id: 'purple', label: 'purple' },
  });
  assert.equal(truth.subject, 'a dinosaur');
  assert.equal(truth.scene, null);
  assert.equal(buildBoxCaption(truth), 'A dinosaur standing in a bowl of custard, wearing a top hat.');
});

test('no-container boxes name the hat and the prop, not a place', () => {
  const truth = buildBoxTruth({
    subject: { noun: 'octopus', article: 'an' }, container: null,
    headwear: { noun: 'sun hat', article: 'a' }, held: { noun: 'magic wand', article: 'a' },
    background: { scenePhrase: 'in a car park' }, tint: null,
  });
  assert.equal(buildBoxCaption(truth), 'An octopus wearing a sun hat and holding a magic wand.');
});

test('two subjects share a container or a prop', () => {
  const sharing = buildBoxTruth({
    subject: { noun: 'frog', article: 'a' },
    companion: { noun: 'panda', article: 'a' },
    container: { noun: 'bathtub', article: 'a', relation: 'sitting in' },
    headwear: null, held: null, background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(sharing), 'A frog and a panda sharing a bathtub.');
  const withProp = buildBoxTruth({
    subject: { noun: 'penguin', article: 'a' },
    companion: { noun: 'fox', article: 'a' },
    container: null, headwear: null,
    held: { noun: 'balloon', article: 'a' },
    background: { scenePhrase: 'on a neon stage' }, tint: null,
  });
  assert.equal(buildBoxCaption(withProp), 'A penguin and a fox with a balloon.');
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
  assert.equal(buildBoxCaption(truth), 'A raccoon sitting in a teacup, wearing sunglasses.');
  const heldPlural = buildBoxTruth({
    subject: { noun: 'robot', article: 'a' },
    container: teacup,
    headwear: null,
    held: { noun: 'headphones', article: 'a' },
    background: { scenePhrase: 'on a neon stage' },
    tint: null,
  });
  assert.equal(buildBoxCaption(heldPlural), 'A robot sitting in a teacup, holding headphones.');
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
  assert.equal(buildBoxCaption(heldOnly), 'A goose floating in a bathtub, holding a baguette.');
  const none = buildBoxTruth({
    subject: { noun: 'goose', article: 'a' }, container: bathtub, headwear: null, held: null,
    background: { scenePhrase: 'at the beach' }, tint: null,
  });
  assert.equal(buildBoxCaption(none), 'A goose floating in a bathtub.');
});
