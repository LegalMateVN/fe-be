import { isSignalingIdentity, signalingIdentity } from './signaling-identity';

const DEVICE = '550e8400-e29b-41d4-a716-446655440000';
const OTHER_DEVICE = '550e8400-e29b-41d4-a716-446655440001';

describe('signalingIdentity', () => {
  it('is stable for the same account and tab', () => {
    expect(signalingIdentity(7, DEVICE)).toBe(signalingIdentity(7, DEVICE));
  });

  it('gives every tab and every account its own identity', () => {
    const identities = new Set([
      signalingIdentity(7, DEVICE),
      signalingIdentity(7, OTHER_DEVICE),
      signalingIdentity(8, DEVICE),
    ]);
    expect(identities.size).toBe(3);
  });

  it('fits what Agora accepts as a user id', () => {
    const identity = signalingIdentity(7, DEVICE);
    expect(identity).toHaveLength(64);
    expect(isSignalingIdentity(identity!)).toBe(true);
  });

  it('refuses input that could never be a real identity', () => {
    expect(signalingIdentity(0, DEVICE)).toBeNull();
    expect(signalingIdentity(-1, DEVICE)).toBeNull();
    expect(signalingIdentity(1.5, DEVICE)).toBeNull();
    expect(signalingIdentity(7, '')).toBeNull();
    expect(signalingIdentity(7, 'not-a-uuid')).toBeNull();
    // Trailing whitespace would hash to a different identity than the
    // same device registered without it.
    expect(signalingIdentity(7, ` ${DEVICE} `)).toBeNull();
  });
});
