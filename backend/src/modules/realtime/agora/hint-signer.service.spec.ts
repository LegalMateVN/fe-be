import { ConfigService } from '@nestjs/config';
import { createVerify, generateKeyPairSync } from 'crypto';
import { HintSignerService } from './hint-signer.service';
import { signalingIdentity } from './signaling-identity';

const IDENTITY = signalingIdentity(7, '550e8400-e29b-41d4-a716-446655440000')!;
const OTHER_IDENTITY = signalingIdentity(
  8,
  '550e8400-e29b-41d4-a716-446655440001',
)!;

function signerWith(key?: string): HintSignerService {
  return new HintSignerService({
    get: () => key,
  } as unknown as ConfigService);
}

function keyPair() {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  return {
    encoded: privateKey
      .export({ format: 'der', type: 'pkcs8' })
      .toString('base64'),
    publicKey,
  };
}

// Verifies the way a browser does: RS256 over
// domain\0keyId\0recipientIdentity\0payload.
function verify(
  publicKey: ReturnType<typeof keyPair>['publicKey'],
  keyId: string,
  identity: string,
  payload: string,
  signature: string,
): boolean {
  return createVerify('sha256')
    .update(
      Buffer.from(
        `legalmate.signaling.hint.v1\0${keyId}\0${identity}\0${payload}`,
        'utf8',
      ),
    )
    .verify(publicKey, Buffer.from(signature, 'base64url'));
}

describe('HintSignerService', () => {
  it('is unconfigured without a key, and signs nothing', () => {
    const signer = signerWith(undefined);
    expect(signer.isConfigured()).toBe(false);
    expect(signer.verificationKey()).toBeNull();
    expect(
      signer.sign('f1c3e9ac-0000-4000-8000-000000000000', IDENTITY),
    ).toBeNull();
  });

  it('refuses a key that is not a usable RSA key', () => {
    expect(signerWith('not base64 at all!!').isConfigured()).toBe(false);
  });

  it('signs a hint a client can verify', () => {
    const { encoded, publicKey } = keyPair();
    const signer = signerWith(encoded);
    const key = signer.verificationKey()!;
    expect(key.algorithm).toBe('RS256');
    const hint = signer.sign('f1c3e9ac-0000-4000-8000-000000000000', IDENTITY)!;
    expect(hint.keyId).toBe(key.keyId);
    expect(
      verify(publicKey, hint.keyId, IDENTITY, hint.payload, hint.signature),
    ).toBe(true);
  });

  it('carries no content, only "come and sync"', () => {
    const { encoded } = keyPair();
    const hint = signerWith(encoded).sign(
      'f1c3e9ac-0000-4000-8000-000000000000',
      IDENTITY,
    )!;
    const payload = JSON.parse(
      Buffer.from(hint.payload, 'base64url').toString('utf8'),
    ) as {
      schema_version: number;
      type: string;
      event_id: string;
      issued_at: number;
      expires_at: number;
    };
    expect(Object.keys(payload).sort()).toEqual([
      'event_id',
      'expires_at',
      'issued_at',
      'schema_version',
      'type',
    ]);
    expect(payload.schema_version).toBe(1);
    expect(payload.type).toBe('realtime.sync_required');
    expect(payload.event_id).toBe('f1c3e9ac-0000-4000-8000-000000000000');
    // A caught hint is worthless a minute later.
    expect(payload.expires_at - payload.issued_at).toBe(60);
  });

  it('binds the signature to one recipient, so a caught hint cannot be replayed at someone else', () => {
    const { encoded, publicKey } = keyPair();
    const hint = signerWith(encoded).sign(
      'f1c3e9ac-0000-4000-8000-000000000000',
      IDENTITY,
    )!;
    expect(
      verify(
        publicKey,
        hint.keyId,
        OTHER_IDENTITY,
        hint.payload,
        hint.signature,
      ),
    ).toBe(false);
  });

  it('refuses to sign for anything that is not an identity', () => {
    const { encoded } = keyPair();
    const signer = signerWith(encoded);
    expect(
      signer.sign('f1c3e9ac-0000-4000-8000-000000000000', 'nope'),
    ).toBeNull();
    expect(signer.sign('not-a-uuid', IDENTITY)).toBeNull();
  });

  it('names the key after its fingerprint, so rotating it makes clients refetch', () => {
    const first = signerWith(keyPair().encoded).verificationKey()!;
    const second = signerWith(keyPair().encoded).verificationKey()!;
    expect(first.keyId).toHaveLength(64);
    expect(first.keyId).not.toBe(second.keyId);
  });
});
