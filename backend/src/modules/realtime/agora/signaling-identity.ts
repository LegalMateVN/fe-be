import { createHash } from 'crypto';

// Bumping this breaks every live session (clients get a new identity and
// log in again), so it stays put across deployments and key rotation.
const IDENTITY_DOMAIN = 'legalmate.signaling.identity.v1';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The name a tab logs in to Agora Signaling under
// (phase2-data-model.md §4, realtime). One function for both sides: the
// token endpoint derives the identity it issues a token for, and the hint
// publisher derives the identities it sends to — so the two can never
// drift apart.
//
// `deviceId` is a v4 uuid the tab generated and only it and this backend
// know, which is what makes the digest unguessable: an outsider cannot
// work out someone else's identity and spam their Agora user channel.
// Hex sha256 is 64 characters, exactly Agora's limit for a user id.
//
// Returns null for input that could never be a real identity — the token
// endpoint answers 400, hint routing skips that device.
export function signalingIdentity(
  userId: number,
  deviceId: string,
): string | null {
  if (!Number.isInteger(userId) || userId <= 0) return null;
  if (typeof deviceId !== 'string' || !UUID_PATTERN.test(deviceId)) return null;
  return createHash('sha256')
    .update(`${IDENTITY_DOMAIN}\0${userId}\0${deviceId}`)
    .digest('hex');
}

export function isSignalingIdentity(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}
