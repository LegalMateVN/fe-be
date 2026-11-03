import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createPrivateKey, createPublicKey, sign } from 'crypto';
import { isSignalingIdentity } from './signaling-identity';

// Bumping this invalidates hints in flight, so it stays put.
const HINT_DOMAIN = 'legalmate.signaling.hint.v1';

// A hint only says "come and sync"; a minute is plenty and keeps a
// captured one from being replayed later.
const HINT_TTL_SECONDS = 60;

export interface HintVerificationKey {
  keyId: string;
  algorithm: 'RS256';
  // Base64url DER SubjectPublicKeyInfo — what Web Crypto's importKey
  // takes as "spki".
  publicKey: string;
}

export interface SignedHint {
  keyId: string;
  payload: string;
  signature: string;
}

// Signs the content-free "something changed, come and sync" hints the
// backend sends over Agora Signaling (phase2-data-model.md §4, realtime).
//
// Anyone inside the same Agora app can publish to someone else's user
// channel, so without a signature an outsider could make a client sync in
// a loop. The signature covers the recipient's identity as well, so a
// hint caught on the wire cannot be replayed at a different person.
//
// AGORA_HINT_SIGNING_KEY is OUR key, not Agora's: a base64 PKCS8 RSA
// private key. Generate one with
//   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 \
//     | openssl pkcs8 -topk8 -nocrypt -outform DER | base64 -w0
//
// The pkcs8 step is what makes it PKCS#8: `genpkey -outform DER` alone
// writes PKCS#1 on some OpenSSL builds, which lands here as
// "wrong tag" and leaves hints unsigned. A good key is base64 that
// starts with MIIEv; MIIEo means PKCS#1.
@Injectable()
export class HintSignerService {
  private readonly logger = new Logger(HintSignerService.name);
  private loaded = false;
  private privateKey: ReturnType<typeof createPrivateKey> | null = null;
  private key: HintVerificationKey | null = null;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    this.load();
    return this.privateKey !== null;
  }

  // The public descriptor only — the signer itself never leaves this
  // class. Clients fetch this over an authenticated HTTPS call and must
  // not trust a key that arrives with a hint.
  verificationKey(): HintVerificationKey | null {
    this.load();
    return this.key;
  }

  sign(eventId: string, recipientIdentity: string): SignedHint | null {
    this.load();
    if (!this.privateKey || !this.key) return null;
    // The event id is always one of ours, so an id of another shape means
    // a caller went wrong — and clients deduplicate on it.
    if (!isUUID(eventId)) return null;
    if (!isSignalingIdentity(recipientIdentity)) return null;
    const issuedAt = Math.floor(Date.now() / 1000);
    const payload = base64url(
      Buffer.from(
        JSON.stringify({
          schema_version: 1,
          type: 'realtime.sync_required',
          event_id: eventId,
          issued_at: issuedAt,
          expires_at: issuedAt + HINT_TTL_SECONDS,
        }),
        'utf8',
      ),
    );
    const message = Buffer.from(
      `${HINT_DOMAIN}\0${this.key.keyId}\0${recipientIdentity}\0${payload}`,
      'utf8',
    );
    const signature = base64url(sign('sha256', message, this.privateKey));
    return { keyId: this.key.keyId, payload, signature };
  }

  private load(): void {
    if (this.loaded) return;
    this.loaded = true;
    const encoded = this.configService
      .get<string>('AGORA_HINT_SIGNING_KEY')
      ?.trim();
    if (!encoded) return;
    try {
      const privateKey = createPrivateKey({
        key: Buffer.from(encoded, 'base64'),
        format: 'der',
        type: 'pkcs8',
      });
      if (privateKey.asymmetricKeyType !== 'rsa') {
        throw new Error('not an RSA key');
      }
      const bits = privateKey.asymmetricKeyDetails?.modulusLength ?? 0;
      if (bits < 2048) throw new Error('key is shorter than 2048 bits');
      const publicKey = createPublicKey(privateKey).export({
        format: 'der',
        type: 'spki',
      });
      this.privateKey = privateKey;
      this.key = {
        // The fingerprint of the public key, so rotating the key gives a
        // new id and clients fetch the new one on their own.
        keyId: createHash('sha256').update(publicKey).digest('hex'),
        algorithm: 'RS256',
        publicKey: base64url(publicKey),
      };
    } catch (error) {
      // Never log the value itself.
      this.logger.error(
        `AGORA_HINT_SIGNING_KEY is not a usable base64 PKCS8 RSA key: ${(error as Error).message}`,
      );
    }
  }
}

function base64url(value: Buffer): string {
  return value.toString('base64url');
}

function isUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
    value,
  );
}
