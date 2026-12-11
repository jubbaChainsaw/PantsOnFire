import test from 'node:test';
import assert from 'node:assert/strict';
import { sendStoreError, ERROR_STATUS } from '../../server/http/errorMap.js';

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('unmapped store errors never fall through as HTTP 200', () => {
  const res = mockRes();
  const handled = sendStoreError(res, { error: 'twotruths-submissions-incomplete' });
  assert.equal(handled, true);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error, 'twotruths-submissions-incomplete');
});

test('session and lock errors use the shared status map', () => {
  const cases = [
    ['session-token-required', 400],
    ['session-player-missing', 410],
    ['lock-timeout', 503],
    ['lobby-ended', 409],
    ['round-not-finished', 409],
  ];
  for (const [code, status] of cases) {
    assert.equal(ERROR_STATUS[code], status);
    const res = mockRes();
    sendStoreError(res, { error: code, lobby: { code: 'ABC' } }, {
      toClientSnapshot: (lobby) => ({ code: lobby?.code || null }),
    });
    assert.equal(res.statusCode, status);
    if (code === 'lock-timeout') assert.equal(res.body.error, 'lobby-busy');
  }
});

test('a successful result does not send an error response', () => {
  const res = mockRes();
  assert.equal(sendStoreError(res, { lobby: { code: 'ABC' } }), false);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, null);
});
