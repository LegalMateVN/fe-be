import { DataSource } from 'typeorm';
import { PushDispatcherService } from './push-dispatcher.service';
import { PushMessage, PushSenderService } from './push-sender.service';

function dispatcherWith(batches: unknown[][], enabled = true) {
  const queue = [...batches];
  const query = jest.fn((sql: string) =>
    sql.includes('RETURNING')
      ? Promise.resolve([queue.shift() ?? [], 0])
      : Promise.resolve([[], 0]),
  );
  const sendToUser = jest
    .fn<Promise<void>, [number, PushMessage]>()
    .mockResolvedValue(undefined);
  const dispatcher = new PushDispatcherService(
    { query } as unknown as DataSource,
    { isEnabled: () => enabled, sendToUser } as unknown as PushSenderService,
  );
  return { dispatcher, query, sendToUser };
}

describe('PushDispatcherService', () => {
  it('claims unsent notifications and pushes each to its owner', async () => {
    const { dispatcher, query, sendToUser } = dispatcherWith([
      [
        {
          id: 5,
          userId: 2,
          type: 'new_message',
          data: { consultationSlug: 'c' },
        },
        { id: 6, userId: 3, type: 'instant_request_incoming', data: {} },
      ],
    ]);
    await dispatcher.dispatch();
    // Stale rows are marked first, then a conditional claim.
    expect(query.mock.calls[0][0]).toContain('"createdAt" <');
    expect(query.mock.calls[1][0]).toContain('FOR UPDATE SKIP LOCKED');
    expect(sendToUser).toHaveBeenCalledTimes(2);
    const [userId, message] = sendToUser.mock.calls[0];
    expect(userId).toBe(2);
    expect(message.data).toEqual({
      kind: 'notification',
      notificationId: '5',
      type: 'new_message',
      data: '{"consultationSlug":"c"}',
    });
    expect(message.urgent).toBe(false);
    expect(message.alert?.('en').body).toBe('You have a new message.');
    // An instant request is urgent and short-lived.
    const instant = sendToUser.mock.calls[1][1];
    expect(instant.urgent).toBe(true);
    expect(instant.ttlMs).toBeLessThanOrEqual(5 * 60 * 1000);
  });

  it('does nothing while push is off', async () => {
    const { dispatcher, query } = dispatcherWith([[{ id: 1 }]], false);
    dispatcher.nudge();
    await dispatcher.sweep();
    expect(query).not.toHaveBeenCalled();
    dispatcher.onModuleDestroy();
  });
});
