import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequiredPictureCredits,
  buildSettingsCreditItems,
} from '../../src/data/pictureLicenseCredits.js';

const require = createRequire(import.meta.url);
const { buildRequiredPictureCredits: buildRequiredPictureCreditsCjs } = require(
  '../../scripts/lib/pictureManifestLicense.cjs',
);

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

test('buildRequiredPictureCredits ESM matches CommonJS implementation on the same fixtures', () => {
  const manifests = [enabledManifest(), disabledManifest()];
  const esmCredits = buildRequiredPictureCredits(manifests);
  const cjsCredits = buildRequiredPictureCreditsCjs(manifests);
  assert.deepEqual(esmCredits, cjsCredits);
});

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

const SETTINGS_THANK_YOUS = [
  {
    name: 'Pexels',
    blurb: 'Royalty-free photo provider used by the picture-pack importer.',
    url: 'https://www.pexels.com/',
  },
  {
    name: 'Pixabay',
    blurb: 'Royalty-free media provider used by the picture-pack importer.',
    url: 'https://pixabay.com/',
  },
  {
    name: 'OpenAI',
    blurb: "AI services used for Grill 'Em response generation workflows.",
    url: 'https://openai.com/',
  },
  {
    name: 'Anthropic',
    blurb: "AI services used for Grill 'Em response generation workflows.",
    url: 'https://www.anthropic.com/',
  },
];

function tajMahalCcBySource(overrides = {}) {
  return {
    provider: 'wikimedia',
    providerId: 'File:Taj_Mahal_Mausoleum,_Agra,_India.jpg',
    contributor: 'Vyacheslav Argenberg',
    contributorProfile: 'https://commons.wikimedia.org/wiki/User:Vyacheslav_Argenberg',
    sourcePageUrl:
      'https://commons.wikimedia.org/wiki/File:Taj_Mahal_Mausoleum,_Agra,_India.jpg',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    licenseType: 'cc-by',
    attributionRequired: true,
    attributionText:
      '"Taj Mahal Mausoleum, Agra, India" by Vyacheslav Argenberg, CC BY 4.0',
    subjectRights: 'architecture-public',
    rightsNotes: '',
    ...overrides,
  };
}

test('buildSettingsCreditItems lists required CC BY Taj Mahal credit before Settings thank-yous', () => {
  const manifests = [
    enabledManifest({
      id: 'wave-02-places',
      label: 'Places Wave',
      entries: [
        validEntry({
          sourceMain: tajMahalCcBySource(),
          sourceImposter: pexelsSource({ attributionRequired: false, attributionText: '' }),
        }),
      ],
    }),
  ];

  const items = buildSettingsCreditItems(manifests, SETTINGS_THANK_YOUS);

  assert.equal(items.length, 5);
  assert.equal(
    items[0].name,
    '"Taj Mahal Mausoleum, Agra, India" by Vyacheslav Argenberg, CC BY 4.0',
  );
  assert.equal(items[1].name, 'Pexels');
  assert.equal(items[1].blurb, SETTINGS_THANK_YOUS[0].blurb);
  assert.equal(items[2].name, 'Pixabay');
  assert.equal(items[2].blurb, SETTINGS_THANK_YOUS[1].blurb);
  assert.equal(items[3].name, 'OpenAI');
  assert.equal(items[3].blurb, SETTINGS_THANK_YOUS[2].blurb);
  assert.equal(items[4].name, 'Anthropic');
  assert.equal(items[4].blurb, SETTINGS_THANK_YOUS[3].blurb);
});