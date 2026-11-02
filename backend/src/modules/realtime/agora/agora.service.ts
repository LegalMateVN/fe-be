import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RtcRole, RtcTokenBuilder, RtmTokenBuilder } from 'agora-token';
import { isSignalingIdentity } from './signaling-identity';

// Agora refuses a token the moment it expires, so clients renew well
// before this. One hour is Agora's own recommendation for RTM.
const TOKEN_TTL_SECONDS = 3600;

// Both come out of the Agora Console as 32 hex characters; checking the
// shape here turns a silent "login rejected" into a startup-time log.
const CREDENTIAL_PATTERN = /^[0-9a-f]{32}$/i;

export interface RtmToken {
  identity: string;
  token: string;
  expiresAt: Date;
}

export interface RtcToken {
  uid: number;
  token: string;
  expiresAt: Date;
}

// Agora credentials and the RTM token builder (phase2-data-model.md §4,
// realtime). Everything is opt-in: with AGORA_ENABLED unset the backend
// runs exactly as before and the frontend falls back to asking
// /realtime/chat-sync on a timer, so chat works without an Agora account.
//
// AGORA_APP_ID / AGORA_APP_CERTIFICATE issue tokens. Sending hints from
// the server needs AGORA_CUSTOMER_ID / AGORA_CUSTOMER_SECRET (the
// RESTful API key) and AGORA_HINT_SIGNING_KEY as well — see
// SignalingRestClient and HintSignerService.
@Injectable()
export class AgoraService {
  private readonly logger = new Logger(AgoraService.name);
  private warned = false;

  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    if (this.configService.get<string>('AGORA_ENABLED')?.trim() !== 'true') {
      return false;
    }
    const valid =
      CREDENTIAL_PATTERN.test(this.appId()) &&
      CREDENTIAL_PATTERN.test(this.appCertificate());
    if (!valid && !this.warned) {
      this.warned = true;
      this.logger.warn(
        'AGORA_ENABLED=true but AGORA_APP_ID / AGORA_APP_CERTIFICATE are not 32 hex characters — realtime stays off, clients poll instead',
      );
    }
    return valid;
  }

  appId(): string {
    return this.configService.get<string>('AGORA_APP_ID')?.trim() ?? '';
  }

  // Issues a token for an identity the caller already authorized — never
  // for an id that came from the client.
  buildRtmToken(identity: string): RtmToken | null {
    if (!this.isEnabled() || !isSignalingIdentity(identity)) return null;
    try {
      const token = RtmTokenBuilder.buildToken(
        this.appId(),
        this.appCertificate(),
        identity,
        TOKEN_TTL_SECONDS,
      );
      if (!token) return null;
      return {
        identity,
        token,
        expiresAt: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000),
      };
    } catch (error) {
      // The builder's message can quote the certificate; keep it out.
      this.logger.error(
        `Could not build an Agora RTM token (${(error as Error).name})`,
      );
      return null;
    }
  }

  // A token to join one call's channel (phase2-data-model.md §4, "Gọi
  // điện trong phiên"). The channel and the uid are decided by the
  // backend — the uid is the caller's ROLE in that call, never an account
  // id, because the other participant can read it.
  //
  // A consultation can run longer than a token lives, so the client asks
  // for another one when the SDK says this is about to expire, exactly as
  // Signaling does.
  buildRtcToken(channelName: string, uid: number): RtcToken | null {
    if (!this.isEnabled() || !channelName || !Number.isInteger(uid)) {
      return null;
    }
    try {
      const token = RtcTokenBuilder.buildTokenWithUid(
        this.appId(),
        this.appCertificate(),
        channelName,
        uid,
        RtcRole.PUBLISHER,
        TOKEN_TTL_SECONDS,
        TOKEN_TTL_SECONDS,
      );
      if (!token) return null;
      return {
        uid,
        token,
        expiresAt: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000),
      };
    } catch (error) {
      // The builder's message can quote the certificate; keep it out.
      this.logger.error(
        `Could not build an Agora RTC token (${(error as Error).name})`,
      );
      return null;
    }
  }

  private appCertificate(): string {
    return (
      this.configService.get<string>('AGORA_APP_CERTIFICATE')?.trim() ?? ''
    );
  }
}
