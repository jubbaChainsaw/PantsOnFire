import test from 'node:test';
import assert from 'node:assert/strict';
import { PICTURE_CONTENT_WAVES } from '../../src/data/pictureWaveRegistry.js';
import {
  PICTURE_DLC_MANIFESTS,
  buildPictureRoundsFromManifest,
  validatePictureDlcManifest,
} from '../../src/data/pictureDlcManifests.js';

test('a single bad picture entry does not drop the rest of the pack', () => {
  const rounds = buildPictureRoundsFromManifest({
    id: 'demo',
    label: 'Demo',
    basePath: '/assets/graphic-packs/picture/demo/images',
    entries: [
      {
        entryId: 'ok',
        main: 'A',
        imposter: 'B',
        mainMediaFile: 'a.jpg',
        imposterMediaFile: 'b.jpg',
      },
      { entryId: 'broken', main: 'C' },
    ],
  });
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0].entryId, 'ok');
});

test('every shipped picture wave still has its minimum number of valid rounds', () => {
  for (const wave of PICTURE_CONTENT_WAVES) {
    if (!wave.shipped) continue;
    const manifest = PICTURE_DLC_MANIFESTS.find((entry) => entry.id === wave.packId);
    assert.ok(manifest, wave.packId);
    assert.equal(validatePictureDlcManifest(manifest), true, wave.packId);
    const rounds = buildPictureRoundsFromManifest(manifest);
    assert.ok(
      rounds.length >= wave.minPairs,
      `${wave.packId} has ${rounds.length}, minimum ${wave.minPairs}`,
    );
  }
});
