import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { AgoraService } from './agora/agora.service';
import { HintSignerService } from './agora/hint-signer.service';
import {
  SignalingPublishError,
  SignalingRestClient,
} from './agora/signaling-rest.client';
import { HintPublisherService } from './hint-publisher.service';
import { RealtimeDeviceService } from './realtime-device.service';

const EVENT_ID = 'f1c3e9ac-0000-4000-8000-000000000000';
const IDENTITY_A = 'a'.repeat(64);
const IDENTITY_B = 'b'.repeat(64);

type Options = {
  recipient?: Partial<User> | null;
  identities?: string[];
  send?: jest.Mock;
  available?: boolean;
};

function publisherWith(options: Options = {}) {
  const send =
    options.send ??
    jest.fn<Promise<void>, [string, string]>().mockResolvedValue(undefined);
  const available = options.available ?? true;
  const service = new HintPublisherService(
    {
      findOne: jest
        .fn()
        .mockResolvedValue(
          options.recipient === undefined
            ? { id: 2, isActive: true }
            : options.recipient,
        ),
    } as unknown as Repository<User>,
    { isEnabled: () => available } as unknown as AgoraService,
    {
      isConfigured: () => available,
      sign: (eventId: string, identity: string) => ({
        keyId: 'k',
        payload: `${eventId}:${identity}`,
        signature: 's',
      }),
    } as unknown as HintSignerService,
    {
      isConfigured: () => available,
      sendPeerMessage: send,
    } as unknown as SignalingRestClient,
    {
      identitiesFor: jest
        .fn()
        .mockResolvedValue(options.identities ?? [IDENTITY_A]),
    } as unknown as RealtimeDeviceService,
  );
  return { service, send };
}

describe('HintPublisherService', () => {
  it('does nothing while Agora is off, and asks to be tried again later', async () => {
    const { service, send } = publisherWith({ available: false });
    expect(service.isAvailable()).toBe(false);
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: false,
      permanent: false,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('sends one hint to every open tab of the recipient', async () => {
    const { service, send } = publisherWith({
      identities: [IDENTITY_A, IDENTITY_B],
    });
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: true,
      permanent: false,
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(
      (send.mock.calls as [string, string][]).map((call) => call[0]),
    ).toEqual([IDENTITY_A, IDENTITY_B]);
  });

  it('is finished when nobody has a tab open — they reconcile when they return', async () => {
    const { service, send } = publisherWith({ identities: [] });
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: true,
      permanent: false,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('gives up on a recipient who is gone or blocked', async () => {
    await expect(
      publisherWith({ recipient: null }).service.publish(EVENT_ID, 2),
    ).resolves.toEqual({ done: false, permanent: true });
    await expect(
      publisherWith({ recipient: { id: 2, isActive: false } }).service.publish(
        EVENT_ID,
        2,
      ),
    ).resolves.toEqual({ done: false, permanent: true });
  });

  it('asks to retry after a network failure', async () => {
    const { service } = publisherWith({
      send: jest.fn().mockRejectedValue(new SignalingPublishError(false)),
    });
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: false,
      permanent: false,
    });
  });

  it('stops retrying when Agora refuses the request itself', async () => {
    const { service } = publisherWith({
      send: jest.fn().mockRejectedValue(new SignalingPublishError(true)),
    });
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: false,
      permanent: true,
    });
  });

  it('retries when only one of two tabs failed for a transient reason', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new SignalingPublishError(false));
    const { service } = publisherWith({
      identities: [IDENTITY_A, IDENTITY_B],
      send,
    });
    await expect(service.publish(EVENT_ID, 2)).resolves.toEqual({
      done: false,
      permanent: false,
    });
  });
});
