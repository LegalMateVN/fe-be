import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Not, Repository } from 'typeorm';
import { roomOpenEndAfter } from '../consultation/consultation-lifecycle.rules';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { AvailabilityStatus } from './enums/lawyer.enums';

// §7: a lawyer whose tabs stopped beating for two minutes goes offline.
const PRESENCE_TIMEOUT_MS = 2 * 60_000;

// Whether a lawyer is reachable right now (phase2-data-model.md §4,
// "Trạng thái sẵn sàng của luật sư").
//
// Only offline / online / available_now are ever stored: `busy` is worked
// out when the profile is read, from whether a consultation of theirs is
// in progress with its room still open (§4, "Kết thúc"). Storing it would mean remembering what to go back to when
// the consultation ends, and losing that on a crash; deriving it cannot
// get stuck.
@Injectable()
export class LawyerPresenceService {
  private readonly logger = new Logger(LawyerPresenceService.name);

  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profiles: Repository<LawyerProfile>,
    @InjectRepository(Consultation)
    private readonly consultations: Repository<Consultation>,
    private readonly platformSettings: PlatformSettingsService,
  ) {}

  // Called on every realtime heartbeat. Only lifts offline → online; a
  // lawyer who turned on "available now" keeps it.
  async heartbeat(userId: number): Promise<void> {
    await this.profiles.update({ userId }, { lastSeenAt: new Date() });
    await this.profiles.update(
      { userId, availabilityStatus: AvailabilityStatus.OFFLINE },
      { availabilityStatus: AvailabilityStatus.ONLINE },
    );
  }

  // The lawyer's own switch for instant consultations. Refused while they
  // are offline: nothing would reach them.
  async setAvailableNow(
    userId: number,
    on: boolean,
  ): Promise<AvailabilityStatus> {
    const target = on
      ? AvailabilityStatus.AVAILABLE_NOW
      : AvailabilityStatus.ONLINE;
    await this.profiles
      .createQueryBuilder()
      .update(LawyerProfile)
      .set({ availabilityStatus: target })
      .where('userId = :userId', { userId })
      .andWhere('"availabilityStatus" != :offline', {
        offline: AvailabilityStatus.OFFLINE,
      })
      .execute();
    const profile = await this.profiles.findOne({
      where: { userId },
      select: ['id', 'availabilityStatus'],
    });
    return profile?.availabilityStatus ?? AvailabilityStatus.OFFLINE;
  }

  // What to show for this profile: `busy` wins over whatever is stored.
  async statusOf(
    lawyerProfileId: number,
    stored: AvailabilityStatus,
  ): Promise<AvailabilityStatus> {
    if (stored === AvailabilityStatus.OFFLINE) return stored;
    const { roomGraceMinutes } = await this.platformSettings.get();
    const busy = await this.consultations.exists({
      where: {
        lawyerProfileId,
        status: ConsultationStatus.IN_PROGRESS,
        endAt: MoreThan(roomOpenEndAfter(new Date(), roomGraceMinutes)),
      },
    });
    return busy ? AvailabilityStatus.BUSY : stored;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async markStaleOffline(): Promise<void> {
    const result = await this.profiles
      .createQueryBuilder()
      .update(LawyerProfile)
      .set({ availabilityStatus: AvailabilityStatus.OFFLINE })
      .where({
        availabilityStatus: Not(AvailabilityStatus.OFFLINE),
        lastSeenAt: LessThan(new Date(Date.now() - PRESENCE_TIMEOUT_MS)),
      })
      .execute();
    if (result.affected) {
      this.logger.debug(`${result.affected} lawyer(s) went offline`);
    }
  }
}
