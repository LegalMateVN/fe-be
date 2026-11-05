import { ConflictException, ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { RequiredReasonDto } from 'src/modules/consultation/dto/consultation-action.dto';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
  SettlementStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { ConsultationMessagesModule } from 'src/modules/consultation-messages/consultation-messages.module';
import { ConsultationMessagesService } from 'src/modules/consultation-messages/consultation-messages.service';
import { ConsultationMessage } from 'src/modules/consultation-messages/schemas/consultation-message.schema';
import { Conversation } from 'src/modules/conversation/entities/conversation.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { ReportCategory } from 'src/modules/report/enums/report.enums';
import { ReportService } from 'src/modules/report/report.service';
import { User } from 'src/modules/user/entities/user.entity';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  TestLawyer,
} from './consultation-fixtures';

const FUNDS = 1_000_000;
const REASON =
  'Luật sư vào phòng nhưng không tư vấn, khách không nhận được gì.';

// What an admin may do about a consultation past its time with no outcome
// (phase2-data-model.md §7): read its messages, which only open up when
// they are evidence for a decision, and cancel it with a full refund. One
// whose lawyer never joined is the noShow run's; this is the case where
// the lawyer did join and still sent nothing.
//
//   npm run test:e2e -- admin-overdue
describe('Admins and overdue consultations (database)', () => {
  const fixtures = new ConsultationFixtures('admin-overdue-test', [
    ConsultationMessagesModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let messages: ConsultationMessagesService;
  let reports: ReportService;
  let messageModel: Model<ConsultationMessage>;
  let admin: User;
  const consultationIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    messages = fixtures.moduleRef.get(ConsultationMessagesService);
    reports = fixtures.moduleRef.get(ReportService);
    messageModel = fixtures.moduleRef.get<Model<ConsultationMessage>>(
      getModelToken(ConsultationMessage.name),
    );
    admin = await fixtures.createUser(Role.ADMIN);
  });

  afterAll(async () => {
    // Mongo has no cascade from Postgres.
    if (consultationIds.length > 0) {
      await messageModel.deleteMany({
        consultationId: { $in: consultationIds },
      });
    }
    await fixtures.cleanUp();
  });

  interface Running {
    client: User;
    lawyer: TestLawyer;
    consultation: Consultation;
    conversationSlug: string;
  }

  // Booked, accepted and started now, with both sides in the room and a
  // message each way.
  async function running(): Promise<Running> {
    const client = await fixtures.createUser(Role.USER, FUNDS);
    const lawyer = await fixtures.createLawyer();
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    await lifecycle.accept(lawyer.user.id, slug);
    const booked = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    const startAt = new Date(Date.now() - MINUTE_MS);
    await dataSource.manager.update(Consultation, booked.id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(booked.id);
    consultationIds.push(booked.id);
    const { slug: conversationSlug } = await dataSource.manager.findOneByOrFail(
      Conversation,
      { id: booked.conversationId! },
    );
    const asClient = { userId: client.id, isLawyer: false };
    const asLawyer = { userId: lawyer.user.id, isLawyer: true };
    await messages.open(asClient, conversationSlug);
    await messages.send(
      asClient,
      conversationSlug,
      'Chào luật sư, tôi gửi hợp đồng.',
      randomUUID(),
    );
    await messages.open(asLawyer, conversationSlug);
    await messages.send(
      asLawyer,
      conversationSlug,
      'Tôi đã nhận.',
      randomUUID(),
    );
    return {
      client,
      lawyer,
      consultation: await dataSource.manager.findOneByOrFail(Consultation, {
        id: booked.id,
      }),
      conversationSlug,
    };
  }

  // Its time ran out a minute ago.
  const runOut = (consultation: Consultation) =>
    dataSource.manager.update(Consultation, consultation.id, {
      startAt: new Date(Date.now() - (DURATION_MINUTES + 1) * MINUTE_MS),
      endAt: new Date(Date.now() - MINUTE_MS),
    });

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  it('keeps the messages private while nothing needs deciding', async () => {
    const { consultation } = await running();

    const detail = await consultations.findOneForAdmin(consultation.slug);
    expect(detail.transcriptAvailable).toBe(false);
    await expect(
      consultations.findTranscriptForAdmin(consultation.slug),
    ).rejects.toThrow(ForbiddenException);
    // Nor can it be cancelled while it is still running.
    await expect(
      lifecycle.cancelByAdmin(admin.id, consultation.slug, REASON),
    ).rejects.toThrow(ConflictException);
  });

  it('opens them once the time is up with no outcome, with who wrote what', async () => {
    const { consultation } = await running();
    await runOut(consultation);

    const detail = await consultations.findOneForAdmin(consultation.slug);
    expect(detail.transcriptAvailable).toBe(true);
    expect(detail.overdueSince).not.toBeNull();
    // The joins are in the log: the evidence the lawyer did turn up.
    expect(detail.events.map((event) => event.type)).toEqual(
      expect.arrayContaining([
        ConsultationEventType.USER_JOINED,
        ConsultationEventType.LAWYER_JOINED,
      ]),
    );

    const transcript = await consultations.findTranscriptForAdmin(
      consultation.slug,
    );
    expect(
      transcript.map((message) => [message.sender, message.content]),
    ).toEqual([
      ['client', 'Chào luật sư, tôi gửi hợp đồng.'],
      ['lawyer', 'Tôi đã nhận.'],
    ]);
  });

  it('opens them for a reported consultation too', async () => {
    const { client, consultation } = await running();
    await reports.create(client.id, consultation.slug, {
      category: ReportCategory.MISCONDUCT,
      description: 'Luật sư trả lời thiếu tôn trọng trong phòng chat.',
    });

    expect(
      (await consultations.findTranscriptForAdmin(consultation.slug)).length,
    ).toBe(2);
  });

  it('cancels an overdue consultation with a full refund and tells both sides', async () => {
    const { client, lawyer, consultation } = await running();
    await runOut(consultation);

    await lifecycle.cancelByAdmin(admin.id, consultation.slug, REASON);

    const cancelled = await reload(consultation.id);
    expect(cancelled).toMatchObject({
      status: ConsultationStatus.CANCELLED,
      settlementStatus: SettlementStatus.REFUNDED,
      cancelledById: admin.id,
      cancelReason: REASON,
    });
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
    for (const userId of [client.id, lawyer.user.id]) {
      const notified = await dataSource.manager.find(Notification, {
        where: { userId, type: NotificationType.CONSULTATION_CANCELLED },
      });
      expect(notified).toHaveLength(1);
      expect(notified[0].data.reason).toBe(REASON);
    }
    // Both sides read it as LegalMateVN's doing, and so does the admin.
    const detail = await consultations.findOneForAdmin(consultation.slug);
    expect(detail.cancelledBy).toBe('admin');
    expect(detail.events.at(-1)).toMatchObject({
      actor: 'admin',
      metadata: { to: ConsultationStatus.CANCELLED },
    });

    // Only once.
    await expect(
      lifecycle.cancelByAdmin(admin.id, consultation.slug, REASON),
    ).rejects.toThrow(ConflictException);
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
  });

  it('cannot undo an outcome that came in first', async () => {
    const { lawyer, consultation } = await running();
    await runOut(consultation);
    await lifecycle.submitSummary(lawyer.user.id, consultation.slug, {
      summary: 'Đã tư vấn.',
      legalBasis: 'Bộ luật Dân sự 2015.',
      recommendations: 'Ký phụ lục.',
    });

    await expect(
      lifecycle.cancelByAdmin(admin.id, consultation.slug, REASON),
    ).rejects.toThrow(ConflictException);
    expect((await reload(consultation.id)).status).toBe(
      ConsultationStatus.COMPLETED,
    );
  });

  // The endpoint's DTO is what refuses a blank one, before the service.
  it('requires a reason', async () => {
    const blank = plainToInstance(RequiredReasonDto, { reason: '   ' });
    expect(await validate(blank)).not.toHaveLength(0);
    const given = plainToInstance(RequiredReasonDto, { reason: REASON });
    expect(await validate(given)).toHaveLength(0);
  });
});
