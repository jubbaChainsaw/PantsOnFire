import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planUpload, tempNameFor } from '../../scripts/lib/ionosDeploy.mjs';

test('upload plan publishes content before the manifest and the stamp last', () => {
  const localFiles = [
    { path: 'build-stamp.json', sha256: 'stamp' },
    { path: '_app/app.js', sha256: 'js' },
    { path: 'index.html', sha256: 'html' },
    { path: 'web-offline-manifest.json', sha256: 'man' },
    { path: 'assets/fonts/a.woff2', sha256: 'font' },
    { path: '.htaccess', sha256: 'ht' },
    { path: 'shell-version.json', sha256: 'shell' },
  ];
  const plan = planUpload({
    localFiles,
    remoteManifest: {
      files: [
        { path: '_app/old.js', sha256: 'old' },
        { path: '_app/app.js', sha256: 'stale' },
        { path: 'assets/fonts/gone.woff2', sha256: 'gone' },
        { path: 'index.html', sha256: 'html' },
      ],
    },
  });
  assert.deepEqual(plan.entries.map((file) => file.path), [
    'web-offline-manifest.json',
    'index.html',
    '.htaccess',
    'shell-version.json',
    'build-stamp.json',
  ]);
  assert.deepEqual(plan.content.map((file) => file.path), ['_app/app.js', 'assets/fonts/a.woff2']);
  assert.deepEqual(plan.retired.sort(), ['_app/old.js', 'assets/fonts/gone.woff2']);
  assert.equal(plan.entries.at(-1).path, 'build-stamp.json');
  assert.equal(plan.entries[0].path, 'web-offline-manifest.json');
});

test('a missing remote manifest uploads every content file', () => {
  const plan = planUpload({
    localFiles: [
      { path: '_app/app.js', sha256: 'js' },
      { path: 'build-stamp.json', sha256: 'stamp' },
    ],
    remoteManifest: null,
  });
  assert.equal(plan.full, true);
  assert.deepEqual(plan.content.map((file) => file.path), ['_app/app.js']);
  assert.equal(plan.retired.length, 0);
});

test('unsafe deploy paths are rejected', () => {
  assert.throws(() => planUpload({ localFiles: [{ path: '../secret', sha256: 'x' }] }));
  assert.equal(tempNameFor('build-stamp.json').endsWith('.tmp'), true);
});

test('the upload script overwrites the pinned host key and plans before the stamp', () => {
  const shell = readFileSync('scripts/ionosUploadDist.sh', 'utf8');
  assert.match(shell, /printf '%s\\n' "\$IONOS_SSH_HOST_KEY" > "\$KNOWN_HOSTS"/);
  assert.doesNotMatch(shell, />> "\$KNOWN_HOSTS"/);
  assert.match(shell, /ionosUpload\.mjs/);
  const uploader = readFileSync('scripts/lib/ionosUpload.mjs', 'utf8');
  assert.match(uploader, /StrictHostKeyChecking=yes/);
  assert.match(uploader, /UserKnownHostsFile/);
});
