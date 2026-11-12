import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { InjectRepository } from '@nestjs/typeorm';
import { App, cert, initializeApp } from 'firebase-admin/app';
import { getMessaging, Message } from 'firebase-admin/messaging';
import { In, Repository } from 'typeorm';
import { PushPlatform, PushToken } from './entities/push-token.entity';

// What one push says. `data` is all the app reads (Android shows the
// notification itself, in its own words); `alert` is the line iOS shows
// by itself, since it does not wake an app for a data-only message.
export interface PushMessage {
  data: Record<string, string>;
  alert?: (language: string) => { title: string; body: string };
  // How long FCM may hold it for an offline phone. A ringing call is
  // worthless once the ringing stops.
  ttlMs: number;
  // Calls and instant requests wake the phone; the rest may wait for it.
  urgent: boolean;
}

// FCM errors that mean the install is gone for good.
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

// Firebase Cloud Messaging (phase2-data-model.md §4, "Push"). Off until
// FIREBASE_SERVICE_ACCOUNT_BASE64 (the service account JSON, base64) or
// FIREBASE_SERVICE_ACCOUNT_FILE is set: then every send is a no-op and the
// app still works on polling and hints, like Agora being off.
@Injectable()
export class PushSenderService implements OnModuleInit {
  private readonly logger = new Logger(PushSenderService.name);
  private app: App | null = null;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(PushToken)
    private readonly tokens: Repository<PushToken>,
  ) {}

  onModuleInit(): void {
    const account = this.serviceAccount();
    if (!account) return;
    try {
      this.app = initializeApp({ credential: cert(account) }, 'legalmate-push');
      this.logger.log(
        `Push on (Firebase project ${String(account.project_id)})`,
      );
    } catch (error) {
      this.logger.error(`Push stays off: ${String(error)}`);
    }
  }

  isEnabled(): boolean {
    return this.app !== null;
  }

  // Every phone of the account. Best effort: a failure is logged, never
  // thrown, since the bell and the polling still carry the news.
  async sendToUser(userId: number, message: PushMessage): Promise<void> {
    if (!this.app) return;
    const tokens = await this.tokens.find({ where: { userId } });
    if (tokens.length === 0) return;
    const messaging = getMessaging(this.app);
    const dead: number[] = [];
    await Promise.all(
      tokens.map(async (token) => {
        try {
          await messaging.send(this.build(token, message));
        } catch (error) {
          const code = (error as { code?: string }).code ?? '';
          if (DEAD_TOKEN_CODES.has(code)) dead.push(token.id);
          else
            this.logger.warn(
              `Push to user id=${userId} failed: ${code || String(error)}`,
            );
        }
      }),
    );
    if (dead.length > 0) await this.tokens.delete({ id: In(dead) });
  }

  private build(token: PushToken, message: PushMessage): Message {
    const ttlSeconds = Math.max(1, Math.round(message.ttlMs / 1000));
    if (token.platform === PushPlatform.IOS) {
      const alert = message.alert?.(token.language);
      return {
        token: token.token,
        data: message.data,
        apns: {
          headers: {
            // A visible alert may go at once; a silent one must be 5.
            'apns-priority': alert ? '10' : '5',
            'apns-expiration': String(
              Math.floor(Date.now() / 1000) + ttlSeconds,
            ),
          },
          payload: {
            aps: alert
              ? { alert, sound: 'default' }
              : { contentAvailable: true },
          },
        },
      };
    }
    // Android: data only, so the app words it from the same texts as the
    // in-app bell, and shows a call full screen.
    return {
      token: token.token,
      data: message.data,
      android: {
        priority: message.urgent ? 'high' : 'normal',
        ttl: message.ttlMs,
      },
    };
  }

  private serviceAccount(): Record<string, string> | null {
    const encoded = this.config
      .get<string>('FIREBASE_SERVICE_ACCOUNT_BASE64')
      ?.trim();
    const file = this.config
      .get<string>('FIREBASE_SERVICE_ACCOUNT_FILE')
      ?.trim();
    try {
      if (encoded) {
        return JSON.parse(
          Buffer.from(encoded, 'base64').toString('utf8'),
        ) as Record<string, string>;
      }
      if (file) {
        return JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
      }
    } catch (error) {
      this.logger.error(
        `Cannot read the Firebase service account: ${String(error)}`,
      );
    }
    return null;
  }
}
