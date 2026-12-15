import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  assertSafePackId,
  assertSafeZipEntry,
  hashesMatch,
  sha256HexSync,
} from '../../nativeShell/contentPackSafety.js';

test('pack ids only allow short lowercase slugs', () => {
  assert.equal(assertSafePackId('wave-01'), 'wave-01');
  assert.throws(() => assertSafePackId('../secrets'), /invalid-pack-id/);
  assert.throws(() => assertSafePackId('Has Spaces'), /invalid-pack-id/);
});

test('zip entries cannot climb out of the pack directory', () => {
  assert.equal(assertSafeZipEntry('images/card.jpg'), 'images/card.jpg');
  assert.throws(() => assertSafeZipEntry('../pack-meta.json'), /unsafe-zip-entry/);
  assert.throws(() => assertSafeZipEntry('/etc/passwd'), /unsafe-zip-entry/);
});

test('sha256 matches node crypto', () => {
  const bytes = new TextEncoder().encode('pants-on-fire');
  const expected = createHash('sha256').update(bytes).digest('hex');
  assert.equal(sha256HexSync(bytes), expected);
  assert.equal(hashesMatch(expected, expected.toUpperCase()), true);
  assert.equal(hashesMatch(expected, 'nope'), false);
});
