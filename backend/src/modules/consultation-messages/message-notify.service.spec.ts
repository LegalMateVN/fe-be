import { Model } from 'mongoose';
import { HintPublisherService } from '../realtime/hint-publisher.service';
import { MessageNotifyService } from './message-notify.service';
import {
  ConsultationMessage,
  MessageNotify,
  NotifyState,
} from './schemas/consultation-message.schema';

interface Row {
  _id: string;
  recipientId: number;
  notify: MessageNotify;
}

// A stand-in for the Mongo collection that understands exactly the three
// calls MessageNotifyService makes. Enough to pin the queue's behaviour
// without a running database; a real Mongo is exercised by the API
// script.
function fakeModel(rows: Row[]) {
  const due = (row: Row, now: Date) =>
    row.notify.state === NotifyState.PENDING &&
    row.notify.attempts < 8 &&
    row.notify.availableAt <= now &&
    (row.notify.leasedUntil === null || row.notify.leasedUntil <= now);

  return {
    rows,
    findOneAndUpdate: jest.fn(
      (
        filter: { 'notify.availableAt': { $lte: Date } },
        update: {
          $set: Record<string, unknown>;
          $inc: Record<string, number>;
        },
      ) => {
        const now = filter['notify.availableAt'].$lte;
        const row = rows
          .filter((candidate) => due(candidate, now))
          .sort(
            (a, b) =>
              a.notify.availableAt.getTime() - b.notify.availableAt.getTime(),
          )[0];
        if (!row) return Promise.resolve(null);
        row.notify.leaseId = update.$set['notify.leaseId'] as string;
        row.notify.leasedUntil = update.$set['notify.leasedUntil'] as Date;
        row.notify.attempts += update.$inc['notify.attempts'];
        return Promise.resolve(row);
      },
    ),
    updateOne: jest.fn(
      (
        filter: { _id: string; 'notify.leaseId': string },
        update: { $set: Record<string, unknown> },
      ) => {
        const row = rows.find(
          (candidate) =>
            candidate._id === filter._id &&
            candidate.notify.leaseId === filter['notify.leaseId'] &&
            candidate.notify.state === NotifyState.PENDING,
        );
        if (!row) return Promise.resolve({ matchedCount: 0 });
        for (const [key, value] of Object.entries(update.$set)) {
          (row.notify as unknown as Record<string, unknown>)[
            key.replace('notify.', '')
          ] = value;
        }
        return Promise.resolve({ matchedCount: 1 });
      },
    ),
    updateMany: jest.fn(
      (_filter: unknown, update: { $set: Record<string, unknown> }) => {
        for (const row of rows) {
          if (
            row.notify.state === NotifyState.PENDING &&
            row.notify.attempts >= 8
          ) {
            for (const [key, value] of Object.entries(update.$set)) {
              (row.notify as unknown as Record<string, unknown>)[
                key.replace('notify.', '')
              ] = value;
            }
          }
        }
        return Promise.resolve({ matchedCount: 0 });
      },
    ),
  };
}

function pending(id: string, overrides: Partial<MessageNotify> = {}): Row {
  return {
    _id: id,
    recipientId: 2,
    notify: {
      ...MessageNotifyService.freshNotify(),
      availableAt: new Date(Date.now() - 1000),
      ...overrides,
    },
  };
}

function serviceWith(
  rows: Row[],
  publish: jest.Mock,
  available = true,
): {
  service: MessageNotifyService;
  model: ReturnType<typeof fakeModel>;
} {
  const model = fakeModel(rows);
  return {
    service: new MessageNotifyService(
      model as unknown as Model<ConsultationMessage>,
      {
        isAvailable: () => available,
        publish,
      } as unknown as HintPublisherService,
    ),
    model,
  };
}

describe('MessageNotifyService.freshNotify', () => {
  it('starts pending, due now, with an event id a client can deduplicate on', () => {
    const notify = MessageNotifyService.freshNotify();
    expect(notify.state).toBe(NotifyState.PENDING);
    expect(notify.attempts).toBe(0);
    expect(notify.leaseId).toBeNull();
    expect(notify.eventId).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('MessageNotifyService.dispatch', () => {
  // A reaction or a recall re-arms an existing message's hint for whoever
  // did not act — which may be the message's own sender.
  it('sends a re-armed hint to its target rather than the recipient', async () => {
    const rows = [
      pending('m1', {
        ...MessageNotifyService.freshNotify(7),
        availableAt: new Date(0),
      }),
    ];
    const publish = jest
      .fn()
      .mockResolvedValue({ done: true, permanent: false });
    const { service } = serviceWith(rows, publish);
    await service.dispatch(1);
    expect(publish).toHaveBeenCalledWith(rows[0].notify.eventId, 7);
  });

  it('publishes each due hint once and marks it published', async () => {
    const rows = [pending('m1'), pending('m2')];
    const publish = jest
      .fn()
      .mockResolvedValue({ done: true, permanent: false });
    const { service } = serviceWith(rows, publish);

    await expect(service.dispatch(10)).resolves.toEqual({
      claimed: 2,
      published: 2,
      failed: 0,
    });
    expect(publish).toHaveBeenCalledTimes(2);
    expect(rows.map((row) => row.notify.state)).toEqual([
      NotifyState.PUBLISHED,
      NotifyState.PUBLISHED,
    ]);
    // The lease is handed back, so nothing holds a published message.
    expect(rows[0].notify.leaseId).toBeNull();
  });

  it('sends the same event id when it retries, so a client drops the duplicate', async () => {
    const rows = [pending('m1')];
    const eventId = rows[0].notify.eventId;
    const publish = jest
      .fn()
      .mockResolvedValueOnce({ done: false, permanent: false })
      .mockResolvedValueOnce({ done: true, permanent: false });
    const { service } = serviceWith(rows, publish);

    await service.dispatch(1);
    expect(rows[0].notify.state).toBe(NotifyState.PENDING);
    // Backed off, so the next run leaves it alone for now.
    expect(rows[0].notify.availableAt.getTime()).toBeGreaterThan(Date.now());
    rows[0].notify.availableAt = new Date(Date.now() - 1);

    await service.dispatch(1);
    expect(
      (publish.mock.calls as [string, number][]).map((call) => call[0]),
    ).toEqual([eventId, eventId]);
    expect(rows[0].notify.state).toBe(NotifyState.PUBLISHED);
  });

  it('backs off further each time', async () => {
    const rows = [pending('m1')];
    const publish = jest
      .fn()
      .mockResolvedValue({ done: false, permanent: false });
    const { service } = serviceWith(rows, publish);

    await service.dispatch(1);
    const first = rows[0].notify.availableAt.getTime() - Date.now();
    rows[0].notify.availableAt = new Date(Date.now() - 1);
    await service.dispatch(1);
    const second = rows[0].notify.availableAt.getTime() - Date.now();
    expect(second).toBeGreaterThan(first);
  });

  it('stops at once on a permanent failure instead of burning the attempts', async () => {
    const rows = [pending('m1')];
    const publish = jest
      .fn()
      .mockResolvedValue({ done: false, permanent: true });
    const { service } = serviceWith(rows, publish);

    await service.dispatch(5);
    expect(publish).toHaveBeenCalledTimes(1);
    expect(rows[0].notify.state).toBe(NotifyState.FAILED);
    expect(rows[0].notify.lastErrorClass).toBe('permanent');
  });

  it('retires a hint that used up its attempts, so the queue stops handing it back', async () => {
    const rows = [pending('m1', { attempts: 8 })];
    const publish = jest.fn();
    const { service } = serviceWith(rows, publish);

    await expect(service.dispatch(5)).resolves.toEqual({
      claimed: 0,
      published: 0,
      failed: 0,
    });
    expect(publish).not.toHaveBeenCalled();
    expect(rows[0].notify.state).toBe(NotifyState.FAILED);
    expect(rows[0].notify.lastErrorClass).toBe('attempts_exhausted');
  });

  it('leaves a hint another worker is holding alone', async () => {
    const rows = [
      pending('m1', {
        leaseId: 'someone-else',
        leasedUntil: new Date(Date.now() + 60_000),
      }),
    ];
    const publish = jest.fn();
    const { service } = serviceWith(rows, publish);

    await expect(service.dispatch(5)).resolves.toEqual({
      claimed: 0,
      published: 0,
      failed: 0,
    });
    expect(publish).not.toHaveBeenCalled();
  });

  it('does not touch the queue while Agora is off', async () => {
    const rows = [pending('m1')];
    const publish = jest.fn();
    const { service, model } = serviceWith(rows, publish, false);

    await service.tick();
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    expect(rows[0].notify.state).toBe(NotifyState.PENDING);
  });
});
