import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, MoreThan, Repository } from 'typeorm';
import { ConsultationLifecycleService } from '../consultation/consultation-lifecycle.service';
import { windowWithdrawal } from '../consultation/consultation-lifecycle.rules';
import {
  ConsultationService,
  ScheduledBooking,
  TimeRange,
} from '../consultation/consultation.service';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { PlatformSetting } from '../platform-settings/entities/platform-setting.entity';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { CreateAvailabilitiesDto } from './dto/lawyer-availability.dto';
import { LawyerAvailability } from './entities/lawyer-availability.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { VerificationStatus } from './enums/lawyer.enums';
import { isExclusionViolation } from './lawyer.mapper';
import { findWindowViolation, WindowViolation } from './lawyer-schedule.rules';

const NO_OVERLAP_CONSTRAINT = 'EX_LawyerAvailabilities_no_overlap';

// A live booking inside one of the lawyer's windows. `withdrawable`: the
// window can still be closed with this booking taken back (rejected or
// cancelled, see windowWithdrawal); false once it has started or is past
// the cut-off, which keeps the window.
export interface MyWindowBooking extends TimeRange {
  slug: string;
  status: ConsultationStatus;
  withdrawable: boolean;
}

export interface MyAvailabilityWindow extends TimeRange {
  id: number;
  // Live scheduled consultations inside it: while there are any, the
  // window can only be removed by taking them back (forceRemove).
  booked: MyWindowBooking[];
}

export interface MyAvailabilityResponse {
  // Every window that hasn't ended yet, oldest first.
  windows: MyAvailabilityWindow[];
  rules: { slotStepMinutes: number; scheduleHorizonDays: number };
  // Users only see the hours once the profile is approved.
  isListed: boolean;
}

// The lawyer's open hours for scheduled consultations (phase2-data-model.md
// §3.1). Windows are free time, not pre-cut slots; overlapping windows are
// refused by EX_LawyerAvailabilities_no_overlap rather than by a check
// here, since two requests can both pass an in-code check.
@Injectable()
export class LawyerAvailabilityService {
  constructor(
    @InjectRepository(LawyerAvailability)
    private readonly availabilityRepository: Repository<LawyerAvailability>,
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly consultationService: ConsultationService,
    private readonly lifecycleService: ConsultationLifecycleService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  async findMine(userId: number): Promise<MyAvailabilityResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const [windows, settings] = await Promise.all([
      this.availabilityRepository.find({
        where: { lawyerProfileId: profile.id, endAt: MoreThan(new Date()) },
        order: { startAt: 'ASC' },
      }),
      this.platformSettingsService.get(),
    ]);
    const booked =
      windows.length === 0
        ? []
        : await this.consultationService.findScheduledBookings(
            profile.id,
            windows[0].startAt,
            windows[windows.length - 1].endAt,
          );
    const now = new Date();
    const toBooking = (booking: ScheduledBooking): MyWindowBooking => ({
      slug: booking.slug,
      status: booking.status,
      startAt: booking.startAt,
      endAt: booking.endAt,
      withdrawable:
        windowWithdrawal(booking, now, settings.cancelCutoffMinutes) !== null,
    });
    return {
      windows: windows.map((window) => ({
        id: window.id,
        startAt: window.startAt,
        endAt: window.endAt,
        booked: booked
          .filter(
            (range) =>
              range.startAt < window.endAt && window.startAt < range.endAt,
          )
          .map(toBooking),
      })),
      rules: {
        slotStepMinutes: settings.slotStepMinutes,
        scheduleHorizonDays: settings.scheduleHorizonDays,
      },
      isListed: profile.verificationStatus === VerificationStatus.APPROVED,
    };
  }

  // All or nothing: one INSERT, so a window overlapping an existing one (or
  // another in the same request) fails the whole batch.
  async create(
    userId: number,
    dto: CreateAvailabilitiesDto,
  ): Promise<MyAvailabilityResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const settings = await this.platformSettingsService.get();
    const now = new Date();

    const rows = dto.windows.map((window) => {
      const range = {
        startAt: new Date(window.startAt),
        endAt: new Date(window.endAt),
      };
      const violation = findWindowViolation(range, now, settings);
      if (violation) {
        throw new BadRequestException(
          windowViolationMessage(violation, settings),
        );
      }
      return { lawyerProfileId: profile.id, ...range };
    });

    try {
      await this.availabilityRepository.insert(rows);
    } catch (error) {
      if (isExclusionViolation(error, NO_OVERLAP_CONSTRAINT)) {
        throw new ConflictException(t('lawyer.availabilityOverlap'));
      }
      throw error;
    }
    return this.findMine(userId);
  }

  // The window's row is locked while checking for bookings inside it, so
  // a booking can't land between the check and the delete — the booking
  // step must read the window it books into FOR SHARE for this to hold.
  async remove(
    userId: number,
    windowId: number,
  ): Promise<MyAvailabilityResponse> {
    const profile = await this.findProfileOrThrow(userId);
    await this.dataSource.transaction(async (manager) => {
      const window = await this.lockWindowOrThrow(manager, profile, windowId);
      const booked = await this.consultationService.findScheduledBookings(
        profile.id,
        window.startAt,
        window.endAt,
        manager,
      );
      if (booked.length > 0) {
        throw new ConflictException(
          t('lawyer.availabilityBooked', { count: booked.length }),
        );
      }
      await manager.delete(LawyerAvailability, { id: window.id });
    });
    return this.findMine(userId);
  }

  // Closes a window that has bookings in it, taking every one of them back
  // first (refunded in full, `reason` sent to each client), all in one
  // transaction under the window's lock — a similar system's "force cancel" when a
  // doctor deletes a working schedule (phase2-data-model.md §3.1).
  async forceRemove(
    userId: number,
    windowId: number,
    reason: string,
  ): Promise<MyAvailabilityResponse> {
    const profile = await this.findProfileOrThrow(userId);
    await this.dataSource.transaction(async (manager) => {
      const window = await this.lockWindowOrThrow(manager, profile, windowId);
      await this.lifecycleService.withdrawFromWindow(
        manager,
        userId,
        window,
        reason,
      );
      await manager.delete(LawyerAvailability, { id: window.id });
    });
    return this.findMine(userId);
  }

  private async lockWindowOrThrow(
    manager: EntityManager,
    profile: LawyerProfile,
    windowId: number,
  ): Promise<LawyerAvailability> {
    const window = await manager
      .getRepository(LawyerAvailability)
      .createQueryBuilder('window')
      .setLock('pessimistic_write')
      .where('window.id = :windowId', { windowId })
      .andWhere('window.lawyerProfileId = :profileId', {
        profileId: profile.id,
      })
      .getOne();
    if (!window) {
      throw new NotFoundException(t('lawyer.availabilityNotFound'));
    }
    return window;
  }

  private async findProfileOrThrow(userId: number): Promise<LawyerProfile> {
    const profile = await this.profileRepository.findOneBy({ userId });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }
}

function windowViolationMessage(
  violation: WindowViolation,
  settings: PlatformSetting,
): string {
  switch (violation) {
    case 'range':
      return t('lawyer.availabilityRange');
    case 'step':
      return t('lawyer.availabilityStep', { step: settings.slotStepMinutes });
    case 'past':
      return t('lawyer.availabilityPast');
    case 'horizon':
      return t('lawyer.availabilityHorizon', {
        days: settings.scheduleHorizonDays,
      });
  }
}
