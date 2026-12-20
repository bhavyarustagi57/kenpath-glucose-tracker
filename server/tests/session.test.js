import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { signSessionToken, verifySessionToken } from '../src/auth/session.js';

describe('signed session tokens', () => {
  const user = { id: 7, email: 'reader@example.com', name: 'Reader' };
  it('round-trips a user identity', () => {
    const token = signSessionToken(user, 'test-secret', 1000);
    assert.deepEqual(verifySessionToken(token, 'test-secret', 2000), user);
  });
  it('rejects tampering, a different secret, and expiry', () => {
    const token = signSessionToken(user, 'test-secret', 1000);
    assert.equal(verifySessionToken(`${token}x`, 'test-secret', 2000), null);
    assert.equal(verifySessionToken(token, 'wrong-secret', 2000), null);
    assert.equal(verifySessionToken(token, 'test-secret', 700_000_000), null);
  });
});
