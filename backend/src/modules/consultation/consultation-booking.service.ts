import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import { DataSource, Repository } from 'typeorm';
import { LawyerAvailability } from '../lawyer/entities/lawyer-availability.entity';
import { LawyerService } from '../lawyer/entities/lawyer-service.entity';
import { VerificationStatus } from '../lawyer/enums/lawyer.enums';
import { isExclusionViolation } from '../lawyer/lawyer.mapper';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { ConversationService } from '../conversation/conversation.service';
import { NotificationService } from '../notification/notification.service';
import { PlatformSetting } from '../platform-settings/entities/platform-setting.entity';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { User } from '../user/entities/user.entity';
import { WalletService } from '../wallet/wallet.service';
import {
  bookingEnd,
  BookingTimeViolation,
  findBookingTimeViolation,
  scheduledRespondBy,
  splitPrice,
} from './consultation-booking.rules';
import {
  ClientConsultation,
  toClientConsultation,
} from './consultation.mapper';
import { CreateConsultationDto } from './dto/create-consultation.dto';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation } from './entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from './enums/consultation.enums';

const LAWYER_TIME_CONSTRAINT = 'EX_Consultations_lawyer_time';
const USER_TIME_CONSTRAINT = 'EX_Consultations_user_time';

// Hiring a lawyer (phase2-data-model.md §4). The consultation, its money
// hold and the lawyer's notification commit together or not at all, so a
// failed hold (not enough money) leaves no request behind.
@Injectable()
export class ConsultationBookingService {
  private readonly logger = new Logger(ConsultationBookingService.name);

  constructor(
    @InjectRepository(LawyerService)
    private readonly serviceRepository: Repository<LawyerService>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly conversationService: ConversationService,
  ) {}

  // A scheduled booking: the start must be one the booking panel offers —
  // inside an open window of the lawyer and free for both sides. Double
  // booking is refused by EX_Consultations_lawyer_time / _user_time, not by
  // a check here, since two requests can both pass an in-code check.
  async bookScheduled(
    clientId: number,
    dto: CreateConsultationDto,
  ): Promise<ClientConsultation> {
    const service = await this.findBookableServiceOrThrow(dto.serviceId);
    const lawyer = service.lawyerProfile;
    if (!service.allowScheduled) {
      throw new BadRequestException(t('consultation.scheduledNotAllowed'));
    }
    if (!lawyer.isAcceptingRequests) {
      throw new BadRequestException(t('consultation.lawyerNotAccepting'));
    }

    const settings = await this.platformSettingsService.get();
    const now = new Date();
    const startAt = new Date(dto.startAt);
    const endAt = bookingEnd(startAt, service.durationMinutes);
    const violation = findBookingTimeViolation(
      { startAt, endAt },
      now,
      settings,
    );
    if (violation) {
      throw new BadRequestException(timeViolationMessage(violation, settings));
    }
    const { platformFee, lawyerEarning } = splitPrice(
      service.price,
      settings.platformFeePercent,
    );

    const consultation = await this.dataSource.transaction(async (manager) => {
      // FOR SHARE: removing a window locks it FOR UPDATE and then checks
      // for bookings inside (LawyerAvailabilityService.remove), so the
      // window can't disappear between this read and the insert.
      const window = await manager
        .getRepository(LawyerAvailability)
        .createQueryBuilder('window')
        .setLock('pessimistic_read')
        .where('window.lawyerProfileId = :lawyerProfileId', {
          lawyerProfileId: lawyer.id,
        })
        .andWhere('window.isHidden = false')
        .andWhere('window.startAt <= :startAt', { startAt })
        .andWhere('window.endAt >= :endAt', { endAt })
        .getOne();
      if (!window) {
        throw new ConflictException(t('consultation.slotUnavailable'));
      }

      // The pair's chat thread, created on their first booking and kept
      // from then on (phase2-data-model.md §3.2).
      const conversation = await this.conversationService.ensureForPair(
        manager,
        clientId,
        lawyer.id,
      );

      let created: Consultation;
      try {
        created = await manager.getRepository(Consultation).save({
          userId: clientId,
          lawyerProfileId: lawyer.id,
          serviceId: service.id,
          conversationId: conversation.id,
          mode: ConsultationMode.SCHEDULED,
          channel: service.channel,
          startAt,
          endAt,
          respondBy: scheduledRespondBy(
            now,
            startAt,
            settings.requestResponseHours,
          ),
          problemDescription: dto.problemDescription,
          serviceName: service.name,
          price: service.price,
          platformFeePercent: settings.platformFeePercent,
          platformFee,
          lawyerEarning,
          status: ConsultationStatus.REQUESTED,
          settlementStatus: SettlementStatus.HELD,
        });
      } catch (error) {
        if (isExclusionViolation(error, LAWYER_TIME_CONSTRAINT)) {
          throw new ConflictException(t('consultation.slotTaken'));
        }
        if (isExclusionViolation(error, USER_TIME_CONSTRAINT)) {
          throw new ConflictException(t('consultation.clientBusy'));
        }
        throw error;
      }

      await this.walletService.holdForConsultation(manager, {
        consultationId: created.id,
        userId: clientId,
        amount: created.price,
      });
      await manager.insert(ConsultationEvent, {
        consultationId: created.id,
        type: ConsultationEventType.STATUS_CHANGED,
        actorId: clientId,
        metadata: { from: null, to: ConsultationStatus.REQUESTED },
      });
      const client = await manager.findOneByOrFail(User, { id: clientId });
      await this.notificationService.create(
        lawyer.userId,
        NotificationType.CONSULTATION_REQUESTED,
        {
          consultationSlug: created.slug,
          clientName: client.name,
          serviceName: created.serviceName,
          startAt: created.startAt.toISOString(),
        },
        manager,
      );
      return created;
    });

    this.logger.log(
      `User id=${clientId} booked consultation id=${consultation.id} with lawyer profile id=${lawyer.id}`,
    );
    return toClientConsultation(consultation, lawyer, {
      now,
      cancelCutoffMinutes: settings.cancelCutoffMinutes,
    });
  }

  // Only what users can see: an active service of an approved lawyer whose
  // account is active (a deleted account drops out of the user join, see
  // User.deletedAt). Anything else is "no such service".
  private async findBookableServiceOrThrow(
    serviceId: number,
  ): Promise<LawyerService> {
    const service = await this.serviceRepository.findOne({
      where: { id: serviceId },
      relations: { lawyerProfile: { user: true } },
    });
    const lawyer = service?.lawyerProfile;
    if (
      !service?.isActive ||
      lawyer?.verificationStatus !== VerificationStatus.APPROVED ||
      !lawyer.user?.isActive
    ) {
      throw new NotFoundException(t('consultation.serviceNotFound'));
    }
    return service;
  }
}

function timeViolationMessage(
  violation: BookingTimeViolation,
  settings: PlatformSetting,
): string {
  switch (violation) {
    case 'step':
      return t('consultation.startStep', { step: settings.slotStepMinutes });
    case 'past':
      return t('consultation.startPast');
    case 'horizon':
      return t('consultation.startHorizon', {
        days: settings.scheduleHorizonDays,
      });
  }
}
