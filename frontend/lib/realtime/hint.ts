import type { HintVerificationKey } from "@/types/conversation";

// Must match HintSignerService on the backend.
const HINT_DOMAIN = "legalmate.signaling.hint.v1";
const SCHEMA_VERSION = 1;
const TYPE_SYNC_REQUIRED = "realtime.sync_required";

// Enough to cover a burst; the oldest ids are dropped.
const MAX_SEEN_EVENTS = 500;

interface HintEnvelope {
  keyId: string;
  payload: string;
  signature: string;
}

interface HintPayload {
  schema_version: number;
  type: string;
  event_id: string;
  issued_at: number;
  expires_at: number;
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, "="));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function isEnvelope(value: unknown): value is HintEnvelope {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.keyId === "string" &&
    typeof candidate.payload === "string" &&
    typeof candidate.signature === "string" &&
    candidate.keyId.length > 0 &&
    candidate.payload.length > 0 &&
    candidate.signature.length > 0
  );
}

// Checks the signed, content-free hints the backend sends over Agora
// Signaling (phase2-data-model.md §4, realtime).
//
// Anyone inside the same Agora app can publish to our user channel, so a
// hint is only acted on when:
//   - its RS256 signature over
//     `domain\0keyId\0ourRtmUserId\0payload` verifies with the key the
//     BACKEND handed us over HTTPS (never a key that came with the hint),
//   - it has not expired, and
//   - its event id has not been seen before.
//
// A hint never carries content; a valid one only means "call chat-sync".
export class HintVerifier {
  private readonly keys = new Map<string, CryptoKey>();
  private readonly seen = new Set<string>();

  constructor(
    private readonly fetchKey: () => Promise<HintVerificationKey>,
  ) {}

  async accept(
    message: string,
    rtmUserId: string,
    nowSeconds: number,
  ): Promise<boolean> {
    let envelope: unknown;
    try {
      envelope = JSON.parse(message);
    } catch {
      return false;
    }
    if (!isEnvelope(envelope)) return false;

    const key = await this.keyFor(envelope.keyId);
    if (!key) return false;
    const signed = new TextEncoder().encode(
      `${HINT_DOMAIN}\0${envelope.keyId}\0${rtmUserId}\0${envelope.payload}`,
    );
    const verified = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      base64UrlToBytes(envelope.signature) as BufferSource,
      signed as BufferSource,
    );
    if (!verified) return false;

    let payload: HintPayload;
    try {
      payload = JSON.parse(
        new TextDecoder().decode(base64UrlToBytes(envelope.payload)),
      ) as HintPayload;
    } catch {
      return false;
    }
    if (payload.schema_version !== SCHEMA_VERSION) return false;
    if (payload.type !== TYPE_SYNC_REQUIRED) return false;
    if (!payload.event_id) return false;
    if (payload.expires_at <= nowSeconds) return false;
    if (this.seen.has(payload.event_id)) return false;

    this.seen.add(payload.event_id);
    if (this.seen.size > MAX_SEEN_EVENTS) {
      this.seen.delete(this.seen.values().next().value as string);
    }
    return true;
  }

  // Cached by key id, so rotating the signing key makes us fetch the new
  // one once and nothing else changes.
  private async keyFor(keyId: string): Promise<CryptoKey | null> {
    const cached = this.keys.get(keyId);
    if (cached) return cached;
    try {
      const descriptor = await this.fetchKey();
      if (descriptor.keyId !== keyId || descriptor.algorithm !== "RS256") {
        return null;
      }
      const key = await crypto.subtle.importKey(
        "spki",
        base64UrlToBytes(descriptor.publicKey) as BufferSource,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      this.keys.set(keyId, key);
      return key;
    } catch {
      return null;
    }
  }
}
