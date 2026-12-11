import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRequiredPictureCredits,
  buildSettingsCreditItems,
} from '../../src/data/pictureLicenseCredits.js';

const require = createRequire(import.meta.url);
const { buildRequiredPictureCredits: buildRequiredPictureCreditsCjs } = require(
  '../../scripts/lib/pictureManifestLicense.cjs',
);

const appPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/App.jsx');

function mashupSource(overrides = {}) {
  return {
    provider: 'wikimedia',
    providerId: 'File:Example_dinosaur_cutout.png',
    contributor: 'Example Contributor',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example_dinosaur_cutout.png',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    licenseType: 'cc-by',
    attributionRequired: true,
    attributionText: 'Dinosaur cutout by Example Contributor, CC BY 4.0',
    subjectRights: 'none',
    rightsNotes: 'Background removed and resized for POF.',
    ...overrides,
  };
}

function mashupManifest(overrides = {}) {
  return {
    id: 'mashup-core-v1',
    label: 'Box on Fire core layers',
    category: 'mashup-layers',
    enabled: true,
    basePath: '/assets/graphic-packs/mashup/mashup-core-v1',
    entries: [
      {
        entryId: 'sb-dinosaur-01',
        slot: 'subject',
        noun: 'dinosaur',
        source: mashupSource(),
      },
    ],
    ...overrides,
  };
}

test('ESM and CJS builders return one credit for a mashup entry.source', () => {
  const manifests = [mashupManifest()];
  const esmCredits = buildRequiredPictureCredits(manifests);
  const cjsCredits = buildRequiredPictureCreditsCjs(manifests);

  assert.deepEqual(esmCredits, cjsCredits);
  assert.equal(esmCredits.length, 1);
  assert.equal(esmCredits[0].name, 'Dinosaur cutout by Example Contributor, CC BY 4.0');
  assert.equal(
    esmCredits[0].url,
    'https://commons.wikimedia.org/wiki/File:Example_dinosaur_cutout.png',
  );
  assert.equal(esmCredits[0].blurb, 'Box on Fire core layers • CC BY 4.0');
});

test('SIL OFL 1.1 Noto layers collapse to one Settings credit with the copyright notice', () => {
  const noto = mashupSource({
    provider: 'noto-emoji',
    providerId: 'emoji_u1f996',
    contributor: 'Google LLC',
    sourcePageUrl: 'https://github.com/googlefonts/noto-emoji',
    license: 'SIL Open Font License 1.1',
    licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
    licenseType: 'ofl-1.1',
    attributionRequired: true,
    attributionText: 'emoji_u1f996.png',
    subjectRights: 'none',
  });
  const manifests = [mashupManifest({
    entries: [
      { entryId: 'sb-trex', slot: 'subject', noun: 'T-rex', source: noto },
      { entryId: 'sb-unicorn', slot: 'subject', noun: 'unicorn', source: { ...noto, providerId: 'emoji_u1f984' } },
    ],
  })];

  const esmCredits = buildRequiredPictureCredits(manifests);
  const cjsCredits = buildRequiredPictureCreditsCjs(manifests);
  assert.deepEqual(esmCredits, cjsCredits);
  assert.equal(esmCredits.length, 1);
  assert.match(esmCredits[0].name, /Copyright 2013 Google LLC/);
  assert.match(esmCredits[0].name, /SIL Open Font License, Version 1\.1/);
  assert.match(esmCredits[0].blurb, /SIL Open Font License 1\.1/);
  assert.equal(esmCredits[0].url, 'https://github.com/googlefonts/noto-emoji');

  const items = buildSettingsCreditItems(manifests, []);
  assert.equal(items.length, 1);
  assert.match(items[0].name, /Noto Emoji 3D by Google LLC/);
});

test('a disabled mashup pack returns []', () => {
  const manifests = [mashupManifest({ enabled: false })];
  assert.deepEqual(buildRequiredPictureCredits(manifests), []);
  assert.deepEqual(buildRequiredPictureCreditsCjs(manifests), []);
});

test('buildSettingsCreditItems dedupes extras against mashup source credits', () => {
  const extras = [
    {
      name: 'Dinosaur cutout by Example Contributor, CC BY 4.0',
      blurb: 'Duplicate thank-you',
      url: 'https://commons.wikimedia.org/wiki/File:Example_dinosaur_cutout.png',
    },
    {
      name: 'Pexels',
      blurb: 'Royalty-free photo provider used by the picture-pack importer.',
      url: 'https://www.pexels.com/',
    },
  ];

  const items = buildSettingsCreditItems([mashupManifest()], extras);
  assert.equal(items.length, 2);
  assert.equal(items[0].name, 'Dinosaur cutout by Example Contributor, CC BY 4.0');
  assert.equal(items[0].blurb, 'Box on Fire core layers • CC BY 4.0');
  assert.equal(items[1].name, 'Pexels');
  assert.equal(items[1].url, 'https://www.pexels.com/');
});

test('App.jsx imports MASHUP_LAYER_MANIFESTS into buildSettingsCreditItems', () => {
  const source = readFileSync(appPath, 'utf8');
  assert.match(
    source,
    /import\s*\{[^}]*\bMASHUP_LAYER_MANIFESTS\b[^}]*\}\s*from\s*['"][^'"]+['"]/,
    'App.jsx should import MASHUP_LAYER_MANIFESTS',
  );
  assert.match(
    source,
    /buildSettingsCreditItems\(\s*\[\s*\.\.\.\(?pictureDlcManifests[^,]*,\s*\.\.\.MASHUP_LAYER_MANIFESTS\s*\]/,
    'App.jsx should pass loaded picture manifests and mashup manifests into buildSettingsCreditItems',
  );
});
