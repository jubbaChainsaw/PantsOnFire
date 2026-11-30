import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { collectSourceProblems } = require('../../scripts/lib/pictureManifestLicense.cjs');
const { buildAttributionFromProvider, buildQueryCandidates, licenseTypeFromWikimedia } = require(
  '../../scripts/lib/pictureImporterAttribution.cjs'
);

test('buildAttributionFromProvider maps a Pexels photo onto a Pexels source block', () => {
  const source = buildAttributionFromProvider('pexels', {
    id: 1234567,
    photographer: 'Alex Pexels',
    photographer_url: 'https://www.pexels.com/@alex/',
    url: 'https://www.pexels.com/photo/example-1234567/',
  });

  assert.equal(source.provider, 'pexels');
  assert.equal(source.licenseType, 'pexels');
  assert.equal(source.attributionRequired, false);
  assert.equal(source.subjectRights, 'none');
  assert.equal(source.contributor, 'Alex Pexels');
  assert.match(source.licenseUrl, /pexels\.com\/license/);
  assert.deepEqual(collectSourceProblems(source, 'sourceMain'), []);
});

test('buildAttributionFromProvider maps Wikimedia CC BY and credits the artist', () => {
  const source = buildAttributionFromProvider('wikimedia', {
    title: 'File:Lion_waiting_in_Namibia.jpg',
    artist: 'Kevin Pluck',
    descriptionUrl: 'https://commons.wikimedia.org/wiki/File:Lion_waiting_in_Namibia.jpg',
    licenseShortName: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  });

  assert.equal(source.licenseType, 'cc-by');
  assert.equal(source.attributionRequired, true);
  assert.match(source.attributionText, /Kevin Pluck/);
  assert.deepEqual(collectSourceProblems(source, 'sourceMain'), []);
});

test('licenseTypeFromWikimedia maps allowed Commons licenses and rejects the rest', () => {
  assert.equal(licenseTypeFromWikimedia('CC0'), 'cc0');
  assert.equal(licenseTypeFromWikimedia('CC0 1.0'), 'cc0');
  assert.equal(licenseTypeFromWikimedia('Public domain'), 'public-domain');
  assert.equal(licenseTypeFromWikimedia('CC BY 2.0'), 'cc-by');
  assert.equal(licenseTypeFromWikimedia('CC BY 4.0'), 'cc-by');
  assert.equal(licenseTypeFromWikimedia('CC BY-SA 2.0'), 'cc-by-sa');
  assert.equal(licenseTypeFromWikimedia('CC BY-SA 4.0'), 'cc-by-sa');
  assert.equal(licenseTypeFromWikimedia('CC BY-SA 3.0'), 'cc-by-sa');
  assert.throws(() => licenseTypeFromWikimedia('CC BY-NC 4.0'), /license/i);
  assert.throws(() => licenseTypeFromWikimedia('CC BY-NC-SA 4.0'), /license/i);
  assert.throws(() => licenseTypeFromWikimedia('All rights reserved'), /license/i);
  assert.throws(() => licenseTypeFromWikimedia(''), /license/i);
  assert.throws(() => licenseTypeFromWikimedia(undefined), /license/i);
});

test('buildAttributionFromProvider throws when a Wikimedia license is CC BY-NC', () => {
  assert.throws(
    () =>
      buildAttributionFromProvider('wikimedia', {
        title: 'File:Restricted_example.jpg',
        artist: 'Someone',
        descriptionUrl: 'https://commons.wikimedia.org/wiki/File:Restricted_example.jpg',
        licenseShortName: 'CC BY-NC 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
      }),
    /license/i
  );
});

test('buildQueryCandidates does not add celebrity, red carpet, or celebrity portrait queries', () => {
  const queries = buildQueryCandidates('red microphone', {
    groupId: 'celebrities',
    fallbackValue: 'Pop Icon',
  });

  assert.ok(Array.isArray(queries));
  assert.ok(queries.includes('red microphone'));
  for (const query of queries) {
    assert.doesNotMatch(query, /red carpet|celebrity portrait|celebrity$/i);
  }
});
