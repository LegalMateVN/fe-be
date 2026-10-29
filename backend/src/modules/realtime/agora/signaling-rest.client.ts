import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isSignalingIdentity } from './signaling-identity';

const BASE_URL = 'https://api.agora.io';
const REQUEST_TIMEOUT_MS = 10_000;

// Agora rejects anything bigger (error -11010).
const MAX_PAYLOAD_BYTES = 32 * 1024;

// The sender shown to the client; the client ignores it and trusts the
// signature instead. Agora only accepts [A-Za-z0-9_.-] here.
const SENDER_ID = 'legalmate-server';

// Whether the outbox should try this hint again, or give up on it.
export class SignalingPublishError extends Error {
  constructor(readonly permanent: boolean) {
    super('Agora Signaling did not accept the peer message');
  }
}

// Sends one peer message through the Agora Signaling REST API
// (POST /dev/v2/project/{appId}/rtm/users/{sender}/peer_messages, Basic
// auth with the RESTful API key). The server does not have to be logged in
// to Signaling to use it.
//
// Success means Agora accepted the message, NOT that the recipient got it
// or read it — which is why the client reconciles over REST anyway
// (phase2-data-model.md §4, realtime).
@Injectable()
export class SignalingRestClient {
  private readonly logger = new Logger(SignalingRestClient.name);

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return this.credentials() !== null;
  }

  async sendPeerMessage(destination: string, payload: string): Promise<void> {
    const credentials = this.credentials();
    if (!credentials) throw new SignalingPublishError(true);
    if (
      !isSignalingIdentity(destination) ||
      Buffer.byteLength(payload, 'utf8') > MAX_PAYLOAD_BYTES
    ) {
      throw new SignalingPublishError(true);
    }
    const appId = this.configService.get<string>('AGORA_APP_ID')?.trim() ?? '';
    const url = `${BASE_URL}/dev/v2/project/${appId}/rtm/users/${SENDER_ID}/peer_messages?wait_for_ack=false`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json;charset=utf-8',
          Authorization: `Basic ${Buffer.from(
            `${credentials.customerId}:${credentials.customerSecret}`,
          ).toString('base64')}`,
        },
        // enable_offline_messaging is deprecated at Agora and useless
        // here: a hint older than a minute is worthless, and a client
        // that was away reconciles on reconnect anyway.
        body: JSON.stringify({ destination, payload }),
        // Never follow a redirect — it would carry the RESTful API key to
        // wherever it points.
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      // Timeout or network: worth another try.
      throw new SignalingPublishError(false);
    }
    if (response.status !== 200) {
      // 4xx is our fault (bad credentials, unknown app) and will not fix
      // itself; 408 and 429 will.
      const permanent =
        response.status >= 300 &&
        response.status < 500 &&
        response.status !== 408 &&
        response.status !== 429;
      this.logger.warn(
        `Agora Signaling answered HTTP ${response.status} (${permanent ? 'permanent' : 'retrying'})`,
      );
      throw new SignalingPublishError(permanent);
    }
    const body = (await response.json().catch(() => null)) as {
      result?: string;
      code?: string;
    } | null;
    if (
      body?.result !== 'success' ||
      (body.code !== 'message_sent' && body.code !== 'message_delivered')
    ) {
      throw new SignalingPublishError(false);
    }
  }

  private credentials(): {
    customerId: string;
    customerSecret: string;
  } | null {
    const customerId =
      this.configService.get<string>('AGORA_CUSTOMER_ID')?.trim() ?? '';
    const customerSecret =
      this.configService.get<string>('AGORA_CUSTOMER_SECRET')?.trim() ?? '';
    // A colon or newline in the id would let it rewrite the Basic auth
    // header.
    if (!customerId || !customerSecret || /[:\r\n]/.test(customerId)) {
      return null;
    }
    return { customerId, customerSecret };
  }
}
