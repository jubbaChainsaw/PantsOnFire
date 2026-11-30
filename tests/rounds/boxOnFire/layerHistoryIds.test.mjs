import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidPromptId } from '../../../src/prompts/promptId.js';
import {
  makeLayerHistoryId, makeBoxId, makeBoxRoundKey, collectBoxLayerHistoryIds,
} from '../../../src/rounds/boxOnFire/layerHistoryIds.js';

const boxA = { empty: false, tint: 'purple', layers: { background: 'bg-moon', container: 'ct-custard', subject: 'sb-dino', headwear: 'hw-top-hat', held: null } };
const boxB = { empty: false, tint: null, layers: { background: 'bg-beach', container: 'ct-teacup', subject: 'sb-octopus', headwear: null, held: 'hd-trumpet' } };

test('layer history ids fit the never-repeat id pattern and are stable', () => {
  const id = makeLayerHistoryId('sb-dino');
  assert.match(id, /^box-layer:[0-9a-f]{8}$/);
  assert.equal(isValidPromptId(id), true);
  assert.equal(makeLayerHistoryId('sb-dino'), id);
  assert.notEqual(makeLayerHistoryId('sb-penguin'), id);
});

test('box ids and round keys are valid, order-independent and change with content', () => {
  assert.equal(isValidPromptId(makeBoxId(boxA)), true);
  const key = makeBoxRoundKey([boxA, boxB, { empty: true }]);
  assert.match(key, /^boxonfire:[0-9a-f]{8}$/);
  assert.equal(makeBoxRoundKey([{ empty: true }, boxB, boxA]), key);
  const changed = { ...boxB, layers: { ...boxB.layers, held: 'hd-kite' } };
  assert.notEqual(makeBoxRoundKey([boxA, changed, { empty: true }]), key);
});

test('collectBoxLayerHistoryIds returns sorted unique valid ids and skips empty boxes', () => {
  const ids = collectBoxLayerHistoryIds({
    p1: { layerHistoryIds: ['box-layer:00000002', 'box-layer:00000001'] },
    p2: { layerHistoryIds: ['box-layer:00000001', 'not valid'] },
    p3: { empty: true },
  });
  assert.deepEqual(ids, ['box-layer:00000001', 'box-layer:00000002']);
});
