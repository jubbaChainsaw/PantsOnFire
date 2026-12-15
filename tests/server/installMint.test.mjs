import test from 'node:test';
import assert from 'node:assert/strict';
import { assertMayMintAppInstallToken } from '../../server/hostingGate.js';

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

test('header-only native mint stays available unless device attestation is required', () => {
  const previous = process.env.POF_REQUIRE_DEVICE_ATTESTATION;
  delete process.env.POF_REQUIRE_DEVICE_ATTESTATION;
  const allowed = mockRes();
  assert.equal(assertMayMintAppInstallToken({
    headers: {
      origin: 'http://localhost:5173',
      'x-pof-client-surface': 'native-shell',
    },
  }, allowed), true);

  process.env.POF_REQUIRE_DEVICE_ATTESTATION = '1';
  const blocked = mockRes();
  assert.equal(assertMayMintAppInstallToken({
    headers: {
      origin: 'http://localhost:5173',
      'x-pof-client-surface': 'native-shell',
    },
  }, blocked), false);
  assert.equal(blocked.statusCode, 503);
  assert.equal(blocked.body.error, 'device-attestation-not-configured');
  if (previous === undefined) delete process.env.POF_REQUIRE_DEVICE_ATTESTATION;
  else process.env.POF_REQUIRE_DEVICE_ATTESTATION = previous;
});
