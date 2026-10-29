import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { signalingIdentity } from './agora/signaling-identity';
import { RealtimeDevice } from './entities/realtime-device.entity';

// A tab heartbeats every minute (see the frontend's realtime client), so
// two missed beats means it is gone — the same 2 minutes §4 uses to put a
// lawyer offline. Rows are kept a little longer than that: a tab whose
// heartbeat is one beat late should still receive its hints.
export const DEVICE_LIVE_MS = 3 * 60 * 1000;
const DEVICE_PRUNE_MS = 5 * 60 * 1000;

// The open tabs of each account: which identity may be issued a token,
// and where a hint has to go (phase2-data-model.md §4, realtime).
@Injectable()
export class RealtimeDeviceService {
  private readonly logger = new Logger(RealtimeDeviceService.name);

  constructor(
    @InjectRepository(RealtimeDevice)
    private readonly devices: Repository<RealtimeDevice>,
  ) {}

  // Registration and heartbeat are the same call: a tab that keeps
  // beating stays routable, one that stops is pruned.
  async touch(userId: number, deviceId: string): Promise<void> {
    await this.devices.upsert(
      { userId, deviceId, lastSeenAt: new Date() },
      { conflictPaths: ['userId', 'deviceId'] },
    );
  }

  async forget(userId: number, deviceId: string): Promise<void> {
    await this.devices.delete({ userId, deviceId });
  }

  // Registration scopes which identity this account may get a token for.
  // It is not proof of anything about the device itself.
  async isLive(userId: number, deviceId: string): Promise<boolean> {
    const device = await this.devices.findOne({
      where: { userId, deviceId },
      select: ['id', 'lastSeenAt'],
    });
    return (
      device !== null &&
      device.lastSeenAt.getTime() > Date.now() - DEVICE_LIVE_MS
    );
  }

  // Every identity a hint for this account has to be sent to. An empty
  // list means nobody is listening right now — not that delivery failed.
  async identitiesFor(userId: number): Promise<string[]> {
    const devices = await this.devices.find({
      where: { userId, lastSeenAt: MoreThan(liveSince()) },
      select: ['deviceId'],
    });
    const identities = new Set<string>();
    for (const device of devices) {
      const identity = signalingIdentity(userId, device.deviceId);
      if (identity) identities.add(identity);
    }
    return [...identities].sort();
  }

  async countLive(userId: number): Promise<number> {
    return this.devices.count({
      where: { userId, lastSeenAt: MoreThan(liveSince()) },
    });
  }

  // Tabs closed without a chance to say goodbye (crash, killed browser).
  async prune(): Promise<void> {
    const result = await this.devices.delete({
      lastSeenAt: LessThan(new Date(Date.now() - DEVICE_PRUNE_MS)),
    });
    if (result.affected) {
      this.logger.debug(`Pruned ${result.affected} stale realtime device(s)`);
    }
  }
}

// Computed per query, not once at module load.
function liveSince(): Date {
  return new Date(Date.now() - DEVICE_LIVE_MS);
}
