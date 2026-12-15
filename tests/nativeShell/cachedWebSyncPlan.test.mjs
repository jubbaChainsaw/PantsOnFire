import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheRecoveryAction, planCachePromotion } from '../../nativeShell/cachedWebSyncPlan.js';

const manifest = {
  buildId: 'stamp-1',
  files: [
    { path: 'index.html', sha256: 'a' },
    { path: '_app/app.js', sha256: 'b' },
    { path: 'assets/clip.mp4', sha256: 'c' },
    { path: '../secret', sha256: 'd' },
  ],
};

test('a manifest published ahead of its stamp is not promoted', () => {
  const decision = planCachePromotion({
    liveBuildId: 'stamp-1',
    cachedBuildId: '',
    manifest: { ...manifest, buildId: 'stamp-2' },
  });
  assert.equal(decision.action, 'abort');
  assert.equal(decision.reason, 'stamp-mismatch');
});

test('an already current cache is left in place and metered sync skips heavy media', () => {
  assert.equal(planCachePromotion({
    liveBuildId: 'stamp-1',
    cachedBuildId: 'stamp-1',
    manifest,
  }).action, 'skip');
  const staged = planCachePromotion({
    liveBuildId: 'stamp-1',
    cachedBuildId: 'old',
    manifest,
    metered: true,
  });
  assert.equal(staged.action, 'stage');
  assert.deepEqual(staged.files.map((file) => file.path), ['index.html', '_app/app.js']);
});

test('a missing cache is restored from the previous root', () => {
  assert.equal(cacheRecoveryAction({ cacheIndexExists: false, previousIndexExists: true }), 'restore-previous');
  assert.equal(cacheRecoveryAction({ cacheIndexExists: true, previousIndexExists: true }), 'keep');
});
