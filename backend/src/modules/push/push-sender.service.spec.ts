import { ConfigService } from '@nestjs/config';
import type { Message } from 'firebase-admin/messaging';
import { Repository } from 'typeorm';
import { PushPlatform, PushToken } from './entities/push-token.entity';
import { PushSenderService } from './push-sender.service';

const send = jest.fn<Promise<string>, [Message]>();

interface SentMessage {
  token: string;
  data: Record<string, string>;
  notification?: unknown;
  android?: unknown;
  apns: {
    headers: Record<string, string>;
    payload: { aps: { alert?: unknown } };
  };
}
jest.mock('firebase-admin/app', () => ({
  initializeApp: jest.fn(() => ({ name: 'legalmate-push' })),
  cert: jest.fn((account: unknown) => account),
}));
jest.mock('firebase-admin/messaging', () => ({
  getMessaging: jest.fn(() => ({ send })),
}));

const account = Buffer.from(
  JSON.stringify({
    project_id: 'legalmatevn',
    client_email: 'x',
    private_key: 'y',
  }),
).toString('base64');

function senderWith(tokens: Partial<PushToken>[], configured = true) {
  const repo = {
    find: jest.fn().mockResolvedValue(tokens),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const config = {
    get: (key: string) =>
      configured && key === 'FIREBASE_SERVICE_ACCOUNT_BASE64'
        ? account
        : undefined,
  } as unknown as ConfigService;
  const sender = new PushSenderService(
    config,
    repo as unknown as Repository<PushToken>,
  );
  sender.onModuleInit();
  return { sender, repo };
}

const message = {
  data: { kind: 'notification', type: 'new_message' },
  alert: (language: string) => ({ title: 'LegalMateVN', body: language }),
  ttlMs: 60_000,
  urgent: false,
};

describe('PushSenderService', () => {
  beforeEach(() => send.mockReset().mockResolvedValue('id'));

  it('stays off without a service account and sends nothing', async () => {
    const { sender, repo } = senderWith([{ id: 1, token: 't' }], false);
    expect(sender.isEnabled()).toBe(false);
    await sender.sendToUser(2, message);
    expect(repo.find).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends data only to Android and an alert in its language to iOS', async () => {
    const { sender } = senderWith([
      {
        id: 1,
        token: 'android-token',
        platform: PushPlatform.ANDROID,
        language: 'vi',
      },
      { id: 2, token: 'ios-token', platform: PushPlatform.IOS, language: 'en' },
    ]);
    await sender.sendToUser(2, { ...message, urgent: true });
    const sent = send.mock.calls.map(([m]) => m as unknown as SentMessage);
    const android = sent.find((m) => m.token === 'android-token')!;
    expect(android.data).toEqual(message.data);
    expect(android.android).toEqual({ priority: 'high', ttl: 60_000 });
    expect(android.notification).toBeUndefined();
    const ios = sent.find((m) => m.token === 'ios-token')!;
    expect(ios.apns.payload.aps.alert).toEqual({
      title: 'LegalMateVN',
      body: 'en',
    });
    expect(ios.apns.headers['apns-priority']).toBe('10');
  });

  it('forgets an install FCM says is gone, keeps the others', async () => {
    send.mockImplementation((m) =>
      (m as { token: string }).token === 'dead'
        ? Promise.reject(
            Object.assign(new Error('gone'), {
              code: 'messaging/registration-token-not-registered',
            }),
          )
        : Promise.resolve('id'),
    );
    const { sender, repo } = senderWith([
      { id: 1, token: 'dead', platform: PushPlatform.ANDROID },
      { id: 2, token: 'alive', platform: PushPlatform.ANDROID },
    ]);
    await sender.sendToUser(2, message);
    expect(repo.delete).toHaveBeenCalledTimes(1);
    const deleted = JSON.stringify(repo.delete.mock.calls[0]);
    expect(deleted).toContain('1');
    expect(deleted).not.toContain('2');
  });

  it('a failing send is logged, never thrown', async () => {
    send.mockRejectedValue(
      Object.assign(new Error('quota'), { code: 'messaging/quota-exceeded' }),
    );
    const { sender, repo } = senderWith([
      { id: 1, token: 't', platform: PushPlatform.ANDROID },
    ]);
    await expect(sender.sendToUser(2, message)).resolves.toBeUndefined();
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
