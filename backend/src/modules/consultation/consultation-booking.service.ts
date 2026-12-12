import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, MoreThan, Repository } from 'typeorm';
import { LawyerAvailability } from '../lawyer/entities/lawyer-availability.entity';
import { LawyerService } from '../lawyer/entities/lawyer-service.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import {
  AvailabilityStatus,
  VerificationStatus,
} from '../lawyer/enums/lawyer.enums';
import { FeePromotionService } from '../fee-promotion/fee-promotion.service';
import { hireFee } from '../lawyer/lawyer-fee.rules';
import { isExclusionViolation } from '../lawyer/lawyer.mapper';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { ConversationService } from '../conversation/conversation.service';
import { NotificationService } from '../notification/notification.service';
import { PlatformSetting } from '../platform-settings/entities/platform-setting.entity';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { VoucherOptionsResponse } from '../promotion/user-voucher.mapper';
import {
  UserVoucherService,
  VoucherReservation,
} from '../promotion/user-voucher.service';
import { HintPublisherService } from '../realtime/hint-publisher.service';
import { User } from '../user/entities/user.entity';
import { WalletService } from '../wallet/wallet.service';
import {
  bookingEnd,
  BookingTimeViolation,
  findBookingTimeViolation,
  instantRespondBy,
  scheduledRespondBy,
  splitPrice,
} from './consultation-booking.rules';
import { roomOpenEndAfter } from './consultation-lifecycle.rules';
import {
  ClientConsultation,
  toClientConsultation,
} from './consultation.mapper';
import {
  CreateConsultationDto,
  CreateInstantConsultationDto,
  VoucherOptionsQueryDto,
} from './dto/create-consultation.dto';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation, paidAmountOf } from './entities/consultation.entity';
import {
  ConsultationChannel,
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
    private readonly hintPublisher: HintPublisherService,
    private readonly userVoucherService: UserVoucherService,
    private readonly feePromotionService: FeePromotionService,
  ) {}

  // The booking step's voucher list (accountant-voucher.md § B4 step 4):
  // what each of the client's vouchers would take off this service hired
  // now, with the fee the hire would carry (a new lawyer's lower fee
  // caps the discount lower). Only a preview: hiring works it out again.
  async voucherOptions(
    clientId: number,
    query: VoucherOptionsQueryDto,
  ): Promise<VoucherOptionsResponse> {
    const service = await this.findBookableServiceOrThrow(query.serviceId);
    const settings = await this.platformSettingsService.get();
    const now = new Date();
    const fee = hireFee(
      service.lawyerProfile,
      settings.platformFeePercent,
      now,
      await this.feePromotionService.offersFor(
        this.dataSource.manager,
        service.lawyerProfile.id,
        now,
      ),
    );
    const { platformFee } = splitPrice(service.price, fee.platformFeePercent);
    return this.userVoucherService.optionsFor(clientId, {
      mode: query.mode,
      price: service.price,
      platformFee,
      now,
    });
  }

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

      const created = await this.createRequest(manager, {
        clientId,
        service,
        settings,
        now,
        mode: ConsultationMode.SCHEDULED,
        channel: channelOf(service),
        startAt,
        endAt,
        respondBy: scheduledRespondBy(
          now,
          startAt,
          settings.requestResponseHours,
        ),
        problemDescription: dto.problemDescription,
        userVoucherId: dto.userVoucherId,
        lawyerTakenMessage: t('consultation.slotTaken'),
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

  // An instant consultation (§4, "Luồng tư vấn ngay"): only while the
  // lawyer has "available now" on and is not in a consultation. It holds
  // the time from now for the service's duration — so nobody else can
  // book the lawyer in that span either — and rings for
  // instantResponseSeconds. Accepting starts it there and then
  // (ConsultationLifecycleService.accept); unanswered, the cron expires
  // and refunds it.
  async bookInstant(
    clientId: number,
    dto: CreateInstantConsultationDto,
  ): Promise<ClientConsultation> {
    const service = await this.findBookableServiceOrThrow(dto.serviceId);
    const lawyer = service.lawyerProfile;
    if (!service.allowInstant) {
      throw new BadRequestException(t('consultation.instantNotAllowed'));
    }
    if (!lawyer.isAcceptingRequests) {
      throw new BadRequestException(t('consultation.lawyerNotAccepting'));
    }
    if (lawyer.availabilityStatus !== AvailabilityStatus.AVAILABLE_NOW) {
      throw new ConflictException(t('consultation.lawyerNotAvailableNow'));
    }

    const settings = await this.platformSettingsService.get();
    const now = new Date();
    const consultation = await this.dataSource.transaction(async (manager) => {
      // Busy (§4): in a consultation whose room is still open, including
      // the grace minutes after its end — the time constraint only sees
      // overlaps. Once the room closes the lawyer is free, even with the
      // outcome still to write.
      const inSession = await manager.exists(Consultation, {
        where: {
          lawyerProfileId: lawyer.id,
          status: ConsultationStatus.IN_PROGRESS,
          endAt: MoreThan(roomOpenEndAfter(now, settings.roomGraceMinutes)),
        },
      });
      if (inSession) {
        throw new ConflictException(t('consultation.lawyerBusy'));
      }
      const created = await this.createRequest(manager, {
        clientId,
        service,
        settings,
        now,
        mode: ConsultationMode.INSTANT,
        channel: channelOf(service),
        startAt: now,
        endAt: bookingEnd(now, service.durationMinutes),
        respondBy: instantRespondBy(now, settings.instantResponseSeconds),
        problemDescription: dto.problemDescription,
        userVoucherId: dto.userVoucherId,
        // Another request ringing, or a booking starting within the span.
        lawyerTakenMessage: t('consultation.lawyerBusy'),
      });
      const client = await manager.findOneByOrFail(User, { id: clientId });
      await this.notificationService.create(
        lawyer.userId,
        NotificationType.INSTANT_REQUEST_INCOMING,
        {
          consultationSlug: created.slug,
          clientName: client.name,
          serviceName: created.serviceName,
          respondBy: created.respondBy.toISOString(),
        },
        manager,
      );
      return created;
    });

    // Rings the lawyer's open tabs, on top of the notification above
    // (§4, "Luồng tư vấn ngay"). After the commit, because a hint only
    // means "ask the backend again" — sending it while the request was
    // still uncommitted would have the portal look and find nothing.
    //
    // Best-effort on purpose, and not through the message outbox: the
    // portal already polls for requests every few seconds, so a hint
    // that does not make it costs a little time, not the request. A
    // failure here must never undo a hold that went through.
    await this.ringLawyer(lawyer.userId, consultation.id);

    this.logger.log(
      `User id=${clientId} requested instant consultation id=${consultation.id} with lawyer profile id=${lawyer.id}`,
    );
    return toClientConsultation(consultation, lawyer, {
      now,
      cancelCutoffMinutes: settings.cancelCutoffMinutes,
    });
  }

  private async ringLawyer(
    lawyerUserId: number,
    consultationId: number,
  ): Promise<void> {
    try {
      await this.hintPublisher.publish(randomUUID(), lawyerUserId);
    } catch (error) {
      this.logger.warn(
        `Could not ring lawyer user id=${lawyerUserId} for instant consultation id=${consultationId}: ${String(error)}`,
      );
    }
  }

  // The part both kinds share, inside the caller's transaction: the pair's
  // chat thread, the consultation with its price and fee split fixed at
  // hire time, the money hold (not enough money rolls it all back) and
  // the first log line. An overlap is refused by
  // EX_Consultations_lawyer_time / _user_time, not by a check here, since
  // two requests can both pass an in-code check.
  private async createRequest(
    manager: EntityManager,
    request: {
      clientId: number;
      service: LawyerService & { lawyerProfile: LawyerProfile };
      settings: PlatformSetting;
      // Hire time: a new lawyer's lower fee applies if it is still running
      // now, whenever the consultation itself takes place.
      now: Date;
      mode: ConsultationMode;
      channel: ConsultationChannel;
      startAt: Date;
      endAt: Date;
      respondBy: Date;
      problemDescription: string;
      // The client's voucher, if they picked one.
      userVoucherId?: number;
      // What the client is told when the lawyer's time is taken.
      lawyerTakenMessage: string;
    },
  ): Promise<Consultation> {
    const { clientId, service, settings } = request;
    const lawyer = service.lawyerProfile;
    // The lowest fee running for the lawyer (§ B8): a fee programme's
    // limit is counted under a lock on the lawyer's member rows.
    const fee = hireFee(
      lawyer,
      settings.platformFeePercent,
      request.now,
      await this.feePromotionService.offersFor(
        manager,
        lawyer.id,
        request.now,
        {
          lock: true,
        },
      ),
    );
    const { platformFee, lawyerEarning } = splitPrice(
      service.price,
      fee.platformFeePercent,
    );
    // Checked and locked before anything is written; what it takes off is
    // capped at this hire's own fee (L1's lower fee included).
    const voucher: VoucherReservation | null = request.userVoucherId
      ? await this.userVoucherService.reserve(
          manager,
          clientId,
          request.userVoucherId,
          {
            mode: request.mode,
            price: service.price,
            platformFee,
            now: request.now,
          },
        )
      : null;
    const discountAmount = voucher?.discountAmount ?? 0;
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
        mode: request.mode,
        channel: request.channel,
        startAt: request.startAt,
        endAt: request.endAt,
        respondBy: request.respondBy,
        problemDescription: request.problemDescription,
        serviceName: service.name,
        price: service.price,
        platformFeePercent: fee.platformFeePercent,
        standardFeePercent: fee.standardFeePercent,
        feePromotionId: fee.feePromotionId,
        platformFee,
        lawyerEarning,
        userVoucherId: voucher?.userVoucherId ?? null,
        discountAmount,
        status: ConsultationStatus.REQUESTED,
        settlementStatus: SettlementStatus.HELD,
      });
    } catch (error) {
      if (isExclusionViolation(error, LAWYER_TIME_CONSTRAINT)) {
        throw new ConflictException(request.lawyerTakenMessage);
      }
      if (isExclusionViolation(error, USER_TIME_CONSTRAINT)) {
        throw new ConflictException(t('consultation.clientBusy'));
      }
      throw error;
    }

    // With a voucher (§ B4): the voucher is spent and the campaign's budget
    // used, the client pays the rest of the price and the PROMOTION fund
    // the discount, so ESCROW still holds the full price. Any step failing
    // rolls the whole hire back.
    if (voucher) {
      await this.userVoucherService.spend(manager, voucher, created.id);
    }
    await this.walletService.holdForConsultation(manager, {
      consultationId: created.id,
      userId: clientId,
      amount: paidAmountOf(created),
    });
    if (voucher) {
      await this.walletService.holdVoucherSubsidy(manager, {
        consultationId: created.id,
        amount: discountAmount,
      });
    }
    await manager.insert(ConsultationEvent, {
      consultationId: created.id,
      type: ConsultationEventType.STATUS_CHANGED,
      actorId: clientId,
      metadata: { from: null, to: ConsultationStatus.REQUESTED },
    });
    return created;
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

// The service decides how its consultations run (§3.1): every one has its
// chat room, and one whose service allows calls can call as well. The
// client has nothing to pick — not calling is always up to them.
function channelOf(service: LawyerService): ConsultationChannel {
  return service.allowsCall
    ? ConsultationChannel.CALL
    : ConsultationChannel.CHAT;
}
