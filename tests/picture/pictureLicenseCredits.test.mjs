import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequiredPictureCredits,
  buildSettingsCreditItems,
} from '../../src/data/pictureLicenseCredits.js';

function nasaSource(overrides = {}) {
  return {
    provider: 'nasa',
    providerId: 'PIA12345',
    contributor: 'NASA/JPL-Caltech',
    contributorProfile: 'https://www.nasa.gov/',
    sourcePageUrl: 'https://images.nasa.gov/details-PIA12345',
    license: 'NASA Media Usage Guidelines',
    licenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    licenseType: 'nasa',
    attributionRequired: true,
    attributionText: 'NASA/JPL-Caltech',
    subjectRights: 'none',
    rightsNotes: '',
    ...overrides,
  };
}

function pexelsSource(overrides = {}) {
  return {
    provider: 'pexels',
    providerId: '1234567',
    contributor: 'Alex Pexels',
    contributorProfile: 'https://www.pexels.com/@alex/',
    sourcePageUrl: 'https://www.pexels.com/photo/example-1234567/',
    license: 'Pexels License',
    licenseUrl: 'https://www.pexels.com/license/',
    licenseType: 'pexels',
    attributionRequired: false,
    attributionText: '',
    subjectRights: 'none',
    rightsNotes: '',
    ...overrides,
  };
}

function validEntry(overrides = {}) {
  return {
    entryId: 'science-01',
    main: 'Nebula Cloud Structure',
    imposter: 'Galaxy Spiral Pattern',
    mainMediaFile: 'science-01-main.jpg',
    imposterMediaFile: 'science-01-imposter.jpg',
    sourceMain: nasaSource(),
    sourceImposter: pexelsSource(),
    ...overrides,
  };
}

function enabledManifest(overrides = {}) {
  return {
    id: 'enabled-pack',
    label: 'Enabled Pack',
    category: 'picture',
    basePath: '/assets/graphic-packs/picture/enabled-pack/images',
    enabled: true,
    entries: [validEntry()],
    ...overrides,
  };
}

function disabledManifest(overrides = {}) {
  return {
    id: 'disabled-pack',
    label: 'Disabled Pack',
    category: 'picture',
    basePath: '/assets/graphic-packs/picture/disabled-pack/images',
    enabled: false,
    entries: [
      validEntry({
        sourceMain: nasaSource({
          attributionText: 'Should not appear',
          sourcePageUrl: 'https://images.nasa.gov/details-hidden',
        }),
      }),
    ],
    ...overrides,
  };
}

test('buildRequiredPictureCredits returns one unique NASA credit from enabled pack and ignores disabled pack', () => {
  const manifests = [
    enabledManifest(),
    disabledManifest(),
    enabledManifest({
      id: 'enabled-pack-dup',
      entries: [
        validEntry({
          sourceMain: nasaSource(),
        }),
      ],
    }),
  ];

  const credits = buildRequiredPictureCredits(manifests);

  assert.equal(credits.length, 1);
  assert.equal(credits[0].name, 'NASA/JPL-Caltech');
  assert.equal(credits[0].url, 'https://images.nasa.gov/details-PIA12345');
  assert.ok(credits[0].blurb.includes('Enabled Pack'));
  assert.ok(!credits.some((c) => c.name === 'Should not appear'));
});

test('buildSettingsCreditItems returns required credits first then extras without duplicate keys', () => {
  const manifests = [enabledManifest()];
  const extraItems = [
    { name: 'Pexels', blurb: 'Stock photos', url: 'https://www.pexels.com/' },
    { name: 'OpenAI', blurb: 'Image generation', url: 'https://openai.com/' },
    {
      name: 'NASA/JPL-Caltech',
      blurb: 'Duplicate thank-you',
      url: 'https://images.nasa.gov/details-PIA12345',
    },
  ];

  const items = buildSettingsCreditItems(manifests, extraItems);

  assert.equal(items.length, 3);
  assert.equal(items[0].name, 'NASA/JPL-Caltech');
  assert.equal(items[1].name, 'Pexels');
  assert.equal(items[2].name, 'OpenAI');

  const keys = items.map((item) => `${item.name}|${item.url}`);
  assert.equal(new Set(keys).size, keys.length);
});