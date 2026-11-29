import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const {
  ALLOWED_LICENSE_TYPES,
  ATTRIBUTION_REQUIRED_TYPES,
  BLOCKED_SUBJECT_RIGHTS,
  RIGHTS_DENYLIST,
  collectSourceProblems,
  collectEntryProblems,
  lintManifest,
} = require('../../scripts/lib/pictureManifestLicense.cjs');

function validSource(overrides = {}) {
  return {
    provider: 'wikimedia',
    providerId: 'File:Example.jpg',
    contributor: 'Jane Wikimedia',
    contributorProfile: 'https://commons.wikimedia.org/wiki/User:Jane',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    licenseType: 'cc-by',
    attributionRequired: true,
    attributionText: 'Photo by Jane Wikimedia, CC BY 4.0',
    subjectRights: 'none',
    rightsNotes: '',
    ...overrides,
  };
}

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

function validManifest(overrides = {}) {
  return {
    id: 'test-pack',
    label: 'Test Pack',
    category: 'picture',
    basePath: '/assets/graphic-packs/picture/test-pack/images',
    entries: [validEntry()],
    ...overrides,
  };
}

function problemsIncludeSubstring(problems, substring) {
  return problems.some((problem) => String(problem).toLowerCase().includes(substring.toLowerCase()));
}

test('collectSourceProblems returns [] for a complete CC BY source', () => {
  const problems = collectSourceProblems(validSource(), 'sourceMain');
  assert.deepEqual(problems, []);
});

test('collectSourceProblems rejects a missing licenseType', () => {
  const { licenseType, ...withoutType } = validSource();
  const problems = collectSourceProblems(withoutType, 'sourceMain');
  assert.ok(problems.length > 0);
  assert.ok(problemsIncludeSubstring(problems, 'licenseType'));
});

test('collectSourceProblems rejects disallowed license types', () => {
  for (const licenseType of ['editorial', 'paid-standard', 'paid-extended', 'unknown']) {
    const problems = collectSourceProblems(validSource({ licenseType }), 'sourceMain');
    assert.ok(problems.length > 0, `expected problems for licenseType ${licenseType}`);
    assert.ok(problemsIncludeSubstring(problems, 'licenseType'));
  }
  assert.ok(ALLOWED_LICENSE_TYPES.includes('cc-by'));
});

test('collectSourceProblems rejects blocked subjectRights', () => {
  for (const subjectRights of BLOCKED_SUBJECT_RIGHTS) {
    const problems = collectSourceProblems(validSource({ subjectRights }), 'sourceMain');
    assert.ok(problems.length > 0, `expected problems for subjectRights ${subjectRights}`);
    assert.ok(problemsIncludeSubstring(problems, 'subjectRights'));
  }
});

test('collectSourceProblems requires non-empty attributionText for attribution-required license types', () => {
  for (const licenseType of ATTRIBUTION_REQUIRED_TYPES) {
    const problems = collectSourceProblems(
      validSource({
        licenseType,
        attributionRequired: true,
        attributionText: '',
      }),
      'sourceMain'
    );
    assert.ok(problems.length > 0, `expected problems for licenseType ${licenseType}`);
    assert.ok(problemsIncludeSubstring(problems, 'attributionText'));
  }
});

test('collectSourceProblems flags Rihanna in attribution text', () => {
  const problems = collectSourceProblems(
    validSource({ attributionText: 'Wax figure of Rihanna at museum' }),
    'sourceMain'
  );
  assert.ok(problems.length > 0);
  assert.ok(problemsIncludeSubstring(problems, 'rihanna') || problemsIncludeSubstring(problems, 'living-celebrity'));
});

test('collectEntryProblems flags Albert Einstein Forest Artwork on main title', () => {
  const problems = collectEntryProblems(validEntry({ main: 'Albert Einstein Forest Artwork' }), 0, {});
  assert.ok(problems.length > 0);
  assert.ok(problemsIncludeSubstring(problems, 'einstein') || problemsIncludeSubstring(problems, 'estate-controlled'));
});

test('collectEntryProblems flags Eiffel Tower at night illumination on main title', () => {
  const problems = collectEntryProblems(validEntry({ main: 'Eiffel Tower at night illumination' }), 0, {});
  assert.ok(problems.length > 0);
  assert.ok(
    problemsIncludeSubstring(problems, 'eiffel') || problemsIncludeSubstring(problems, 'landmark-permission')
  );
});

test('collectEntryProblems does not flag Gordon Setter Dog Portrait as Gordon Ramsay', () => {
  const problems = collectEntryProblems(validEntry({ main: 'Gordon Setter Dog Portrait' }), 0, {});
  const denyHits = problems.filter((problem) => /\bgordon\b/i.test(problem));
  assert.equal(denyHits.length, 0);
  assert.ok(Array.isArray(RIGHTS_DENYLIST));
});

test('lintManifest reports missing sourceMain when checkFiles is false', () => {
  const entry = validEntry();
  delete entry.sourceMain;
  const result = lintManifest(validManifest({ entries: [entry] }), { checkFiles: false });
  assert.equal(result.ok, false);
  assert.ok(Array.isArray(result.problems));
  assert.ok(result.problems.every((problem) => typeof problem === 'string'));
  assert.ok(problemsIncludeSubstring(result.problems, 'sourceMain'));
});

test('lintManifest with checkFiles flags tiny main jpg and gif imposter', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'pof-picture-license-'));
  const mediaDir = path.join(tmpDir, 'public', 'assets', 'graphic-packs', 'picture', 'test-pack', 'images');
  mkdirSync(mediaDir, { recursive: true });
  writeFileSync(path.join(mediaDir, 'science-01-main.jpg'), Buffer.alloc(64));
  writeFileSync(path.join(mediaDir, 'science-01-imposter.gif'), Buffer.alloc(16 * 1024));

  const entry = validEntry({
    imposterMediaFile: 'science-01-imposter.gif',
  });
  const result = lintManifest(validManifest({ entries: [entry] }), {
    repoRoot: tmpDir,
    checkFiles: true,
  });

  assert.equal(result.ok, false);
  assert.ok(Array.isArray(result.problems));
  assert.ok(result.problems.every((problem) => typeof problem === 'string'));
  assert.ok(
    result.problems.some((problem) => /science-01-main\.jpg/i.test(problem) && /size|byte|small|minimum/i.test(problem)),
    `expected tiny main file problem, got: ${JSON.stringify(result.problems)}`
  );
  assert.ok(
    result.problems.some((problem) => /science-01-imposter\.gif/i.test(problem) && /extension|format|allowed/i.test(problem)),
    `expected gif extension problem, got: ${JSON.stringify(result.problems)}`
  );
});