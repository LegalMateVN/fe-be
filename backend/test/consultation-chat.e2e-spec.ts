import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomUUID } from 'crypto';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationSchedulerService } from 'src/modules/consultation/consultation-scheduler.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { ConsultationEvent } from 'src/modules/consultation/entities/consultation-event.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { ConsultationMessagesModule } from 'src/modules/consultation-messages/consultation-messages.module';
import { ConsultationMessagesService } from 'src/modules/consultation-messages/consultation-messages.service';
import { MessageRetentionService } from 'src/modules/consultation-messages/message-retention.service';
import { ConsultationAttachmentService } from 'src/modules/consultation-messages/consultation-attachment.service';
import { ConsultationMessage } from 'src/modules/consultation-messages/schemas/consultation-message.schema';
import { Conversation } from 'src/modules/conversation/entities/conversation.entity';
import { MinioService } from 'src/modules/minio/minio.service';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { PlatformSettingsService } from 'src/modules/platform-settings/platform-settings.service';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  TestLawyer,
} from './consultation-fixtures';

const BALANCE = 1_000_000;

// A real PNG signature: the upload is judged by the leading bytes, not by
// the type the client declares (§3.2).
const PNG = Buffer.from('89504e470d0a1a0a0000000d', 'hex');

// What multer hands the controller: the filename arrives latin1-decoded
// from UTF-8 bytes, which fixMulterFilenameEncoding undoes.
const upload = (name: string, buffer = PNG): Express.Multer.File =>
  ({
    buffer,
    originalname: Buffer.from(name, 'utf8').toString('latin1'),
    size: buffer.length,
    mimetype: 'image/png',
  }) as Express.Multer.File;

// The consultation chat against the real stack: Postgres for the threads
// and consultations, MongoDB for the messages (backend/.env, migrations
// applied). Agora is not involved — a hint is queued on the message and
// stays pending, which is exactly what AGORA_ENABLED=false looks like.
//
//   npm run test:e2e -- consultation-chat
describe('ConsultationMessagesService (database)', () => {
  // The fixtures connect MongoDB for every consultation spec.
  const fixtures = new ConsultationFixtures('chat-test', [
    ConsultationMessagesModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let scheduler: ConsultationSchedulerService;
  let messages: ConsultationMessagesService;
  let consultations: ConsultationService;
  let settings: PlatformSettingsService;
  let retention: MessageRetentionService;
  let attachments: ConsultationAttachmentService;
  let minio: MinioService;
  let messageModel: Model<ConsultationMessage>;
  const conversationIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    scheduler = fixtures.moduleRef.get(ConsultationSchedulerService);
    messages = fixtures.moduleRef.get(ConsultationMessagesService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    settings = fixtures.moduleRef.get(PlatformSettingsService);
    retention = fixtures.moduleRef.get(MessageRetentionService);
    attachments = fixtures.moduleRef.get(ConsultationAttachmentService);
    minio = fixtures.moduleRef.get(MinioService);
    messageModel = fixtures.moduleRef.get<Model<ConsultationMessage>>(
      getModelToken(ConsultationMessage.name),
    );
  });

  afterAll(async () => {
    // Mongo has no cascade from Postgres, so the spec clears its own
    // messages before the threads go.
    if (conversationIds.length > 0) {
      await messageModel.deleteMany({
        conversationId: { $in: conversationIds },
      });
    }
    await fixtures.cleanUp();
  });

  interface Room {
    client: User;
    lawyer: TestLawyer;
    consultation: Consultation;
    conversation: Conversation;
  }

  // A booking taken all the way to in_progress, which is the only state
  // the two sides may talk in (§4).
  async function openRoom(): Promise<Room> {
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const lawyer = await fixtures.createLawyer();
    const booked = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const consultation = await dataSource.manager.findOneByOrFail(
      Consultation,
      { slug: booked.slug },
    );
    await lifecycle.accept(lawyer.user.id, consultation.slug);
    // Move the booked hour to right now, the way the other cron specs do,
    // so the cron's start step applies without waiting two days.
    const startAt = new Date(Date.now() - MINUTE_MS);
    await dataSource.manager.update(Consultation, consultation.id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(consultation.id);
    const conversation = await dataSource.manager.findOneByOrFail(
      Conversation,
      { id: consultation.conversationId! },
    );
    conversationIds.push(conversation.id);
    return {
      client,
      lawyer,
      consultation: await dataSource.manager.findOneByOrFail(Consultation, {
        id: consultation.id,
      }),
      conversation,
    };
  }

  // Puts the whole booked hour in the past, ending `minutesAgo` minutes
  // ago (CHK_Consultations_range wants startAt < endAt), so the
  // time-is-up steps apply.
  async function expireRoom(room: Room, minutesAgo = 1): Promise<Date> {
    const endAt = new Date(Date.now() - minutesAgo * MINUTE_MS);
    await dataSource.manager.update(Consultation, room.consultation.id, {
      startAt: new Date(endAt.getTime() - DURATION_MINUTES * MINUTE_MS),
      endAt,
    });
    return endAt;
  }

  // The inbox's first page: every test viewer has only a few threads.
  const inboxOf = async (viewer: { userId: number; isLawyer: boolean }) =>
    (await messages.inboxPage(viewer)).threads;

  const asClient = (room: Room) => ({
    userId: room.client.id,
    isLawyer: false,
  });
  const asLawyer = (room: Room) => ({
    userId: room.lawyer.user.id,
    isLawyer: true,
  });

  it('gives a booking a thread for the pair, and reuses it next time', async () => {
    const room = await openRoom();
    expect(room.consultation.conversationId).toBe(room.conversation.id);

    // A second booking with the same lawyer talks in the same thread.
    const second = await booking.bookScheduled(room.client.id, {
      serviceId: room.lawyer.service.id,
      startAt: new Date(
        room.lawyer.startAt.getTime() + DURATION_MINUTES * MINUTE_MS,
      ).toISOString(),
      problemDescription: 'Một việc khác.',
    });
    const other = await dataSource.manager.findOneByOrFail(Consultation, {
      slug: second.slug,
    });
    expect(other.conversationId).toBe(room.conversation.id);
  });

  it('tells each side where their chat room is', async () => {
    const room = await openRoom();
    const forClient = await consultations.findOneForClient(
      room.client.id,
      room.consultation.slug,
    );
    expect(forClient.conversationSlug).toBe(room.conversation.slug);
    const forLawyer = await consultations.findOneForLawyer(
      room.lawyer.user.id,
      room.consultation.slug,
    );
    expect(forLawyer.conversationSlug).toBe(room.conversation.slug);
  });

  it('carries a message both ways, with the hint queued on it', async () => {
    const room = await openRoom();
    const sent = await messages.send(
      asClient(room),
      room.conversation.slug,
      '  Chào luật sư, tôi cần tư vấn.  ',
      randomUUID(),
    );
    expect(sent.content).toBe('Chào luật sư, tôi cần tư vấn.');
    expect(sent.mine).toBe(true);

    const stored = await messageModel.findById(sent.id).orFail();
    expect(stored.recipientId).toBe(room.lawyer.user.id);
    expect(stored.consultationId).toBe(room.consultation.id);
    // Written in the same insert as the message, so the announcement can
    // never go missing (§4, realtime).
    expect(stored.notify.state).toBe('pending');
    expect(stored.notify.attempts).toBe(0);

    // The lawyer sees it as the other side's message.
    const lawyerView = await messages.history(
      asLawyer(room),
      room.conversation.slug,
      undefined,
      50,
    );
    expect(lawyerView.messages[0].content).toBe(
      'Chào luật sư, tôi cần tư vấn.',
    );
    expect(lawyerView.messages[0].mine).toBe(false);
  });

  it('stores one message when Send is pressed twice', async () => {
    const room = await openRoom();
    const clientMessageId = randomUUID();
    const first = await messages.send(
      asClient(room),
      room.conversation.slug,
      'Gửi hai lần',
      clientMessageId,
    );
    const again = await messages.send(
      asClient(room),
      room.conversation.slug,
      'Gửi hai lần',
      clientMessageId,
    );
    expect(again.id).toBe(first.id);
    await expect(
      messageModel.countDocuments({ conversationId: room.conversation.id }),
    ).resolves.toBe(1);
  });

  it('never puts what was said into the notification', async () => {
    const room = await openRoom();
    const secret = 'Hợp đồng ghi số tiền 1.250.000.000 đồng';
    await messages.send(
      asClient(room),
      room.conversation.slug,
      secret,
      randomUUID(),
    );
    const notification = await dataSource.manager.findOneOrFail(Notification, {
      where: {
        userId: room.lawyer.user.id,
        type: NotificationType.NEW_MESSAGE,
      },
    });
    // The bell is rendered from `type` + `data` (§3.1), and `data` must
    // carry no message text: a notification is read by whoever opens the
    // app, and will later be pushed to a device.
    expect(JSON.stringify(notification.data)).not.toContain(secret);
    expect(notification.data).toEqual({
      // The bell opens the room itself, so it needs the thread's slug
      // and not only the consultation's.
      conversationSlug: room.conversation.slug,
      consultationSlug: room.consultation.slug,
      serviceName: room.consultation.serviceName,
      name: room.client.name,
    });
  });

  it('moves the thread up the inbox and counts the unread for the other side', async () => {
    const room = await openRoom();
    await messages.send(
      asClient(room),
      room.conversation.slug,
      'Tin thứ nhất',
      randomUUID(),
    );
    const thread = await dataSource.manager.findOneByOrFail(Conversation, {
      id: room.conversation.id,
    });
    expect(thread.lastMessageAt).not.toBeNull();

    await expect(messages.unreadCount(room.lawyer.user.id)).resolves.toBe(1);
    // The sender has nothing unread of their own.
    await expect(messages.unreadCount(room.client.id)).resolves.toBe(0);

    const inbox = await inboxOf(asLawyer(room));
    expect(inbox[0].conversationSlug).toBe(room.conversation.slug);
    expect(inbox[0].lastMessage?.content).toBe('Tin thứ nhất');
    expect(inbox[0].lastMessage?.mine).toBe(false);
    expect(inbox[0].unreadCount).toBe(1);
    expect(inbox[0].otherParty.name).toBe(room.client.name);
  });

  it('pages the inbox in order, and searches names on the server', async () => {
    const lawyer = await fixtures.createLawyer();
    const base = Date.now() - 60 * MINUTE_MS;
    // Two threads spoken at the same moment (the id breaks the tie), one
    // nobody has written in yet (last), and a deleted client.
    const spoken = [base + 3000, base + 2000, base + 2000, base + 1000, null];
    const threads: Conversation[] = [];
    for (const [index, at] of spoken.entries()) {
      const client = await fixtures.createUser(Role.USER);
      await dataSource.manager.update(User, client.id, {
        name: `Khách Trang ${index} ${client.id}`,
      });
      const thread = await dataSource.manager.save(Conversation, {
        userId: client.id,
        lawyerProfileId: lawyer.profile.id,
        lastMessageAt: at === null ? null : new Date(at),
      });
      conversationIds.push(thread.id);
      threads.push(thread);
    }
    const expected = [
      threads[0],
      // Same time: the higher id first.
      ...[threads[1], threads[2]].sort((a, b) => b.id - a.id),
      threads[3],
      threads[4],
    ].map((thread) => thread.slug);
    const viewer = { userId: lawyer.user.id, isLawyer: true };

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let pages = 0; pages < 5; pages++) {
      const page = await messages.inboxPage(viewer, { cursor, limit: 2 });
      seen.push(...page.threads.map((thread) => thread.conversationSlug));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    expect(seen).toEqual(expected);
    // The other side of every row comes from one lookup for the page.
    const firstPage = await messages.inboxPage(viewer, { limit: 2 });
    expect(firstPage.threads[0].otherParty.name).toMatch(/^Khách Trang 0 /);

    // A name not loaded yet is found by the server, case and all.
    const found = await messages.inboxPage(viewer, { search: 'khách trang 3' });
    expect(found.threads.map((thread) => thread.conversationSlug)).toEqual([
      threads[3].slug,
    ]);
    expect(found.nextCursor).toBeNull();
    // Typed without the accents, as on a phone keyboard.
    const plain = await messages.inboxPage(viewer, { search: 'KHACH TRANG 3' });
    expect(plain.threads.map((thread) => thread.conversationSlug)).toEqual([
      threads[3].slug,
    ]);
    // % and _ are letters here, not patterns.
    const literal = await messages.inboxPage(viewer, { search: '%' });
    expect(literal.threads).toEqual([]);

    // A deleted account has no name left to match, but keeps its thread.
    await dataSource.manager.softDelete(User, threads[3].userId);
    const afterDelete = await messages.inboxPage(viewer, {
      search: 'khách trang 3',
    });
    expect(afterDelete.threads).toEqual([]);
    const still = await messages.inboxPage(viewer, { limit: 10 });
    const deleted = still.threads.find(
      (thread) => thread.conversationSlug === threads[3].slug,
    );
    expect(deleted?.otherParty.isDeleted).toBe(true);
  });

  it('rings the bell once per thread, not once per message', async () => {
    const room = await openRoom();
    for (const text of ['một', 'hai', 'ba']) {
      await messages.send(
        asClient(room),
        room.conversation.slug,
        text,
        randomUUID(),
      );
    }
    await expect(
      dataSource.manager.countBy(Notification, {
        userId: room.lawyer.user.id,
        type: NotificationType.NEW_MESSAGE,
      }),
    ).resolves.toBe(1);
  });

  // §4, "Vắng mặt": the client turns up by opening the room, the lawyer
  // only by doing something in it — a message here, or a call.
  it('marks the other side read, and counts a message as the lawyer turning up', async () => {
    const room = await openRoom();
    const slug = room.conversation.slug;
    const count = (type: ConsultationEventType) =>
      dataSource.manager.countBy(ConsultationEvent, {
        consultationId: room.consultation.id,
        type,
      });
    await messages.send(
      asClient(room),
      slug,
      'Luật sư đọc chưa?',
      randomUUID(),
    );
    await messages.open(asClient(room), slug);
    await messages.open(asLawyer(room), slug);

    await expect(messages.unreadCount(room.lawyer.user.id)).resolves.toBe(0);
    await expect(count(ConsultationEventType.USER_JOINED)).resolves.toBe(1);
    // Looking is not turning up.
    await expect(count(ConsultationEventType.LAWYER_JOINED)).resolves.toBe(0);

    await messages.send(asLawyer(room), slug, 'Tôi đây.', randomUUID());
    await messages.send(asLawyer(room), slug, 'Anh hỏi đi.', randomUUID());
    await expect(count(ConsultationEventType.LAWYER_JOINED)).resolves.toBe(1);
  });

  it('refuses anyone who is not one of the two sides', async () => {
    const room = await openRoom();
    const stranger = await fixtures.createUser(Role.USER);
    await expect(
      messages.history(
        { userId: stranger.id, isLawyer: false },
        room.conversation.slug,
        undefined,
        50,
      ),
    ).rejects.toThrow(ForbiddenException);
    // A lawyer cannot read a thread that is not theirs either.
    const otherLawyer = await fixtures.createLawyer();
    await expect(
      messages.history(
        { userId: otherLawyer.user.id, isLawyer: true },
        room.conversation.slug,
        undefined,
        50,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('opens the room joinEarlyMinutes before the start, and not sooner', async () => {
    const room = await openRoom();
    const { joinEarlyMinutes } = await settings.get();
    // Back to confirmed, starting just inside the early window.
    const startAt = new Date(Date.now() + (joinEarlyMinutes - 1) * MINUTE_MS);
    await dataSource.manager.update(Consultation, room.consultation.id, {
      status: ConsultationStatus.CONFIRMED,
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });

    const early = await messages.room(asClient(room), room.conversation.slug);
    expect(early.canSend).toBe(true);
    expect(early.activeConsultation?.hasStarted).toBe(false);
    expect(early.roomOpensBeforeMinutes).toBe(joinEarlyMinutes);
    const sent = await messages.send(
      asClient(room),
      room.conversation.slug,
      'Em gửi trước hợp đồng nhé.',
      randomUUID(),
    );
    expect(sent.content).toBe('Em gửi trước hợp đồng nhé.');

    // Looking in early is not turning up: the no-show check must still
    // see nobody (§4, §7).
    await messages.open(asLawyer(room), room.conversation.slug);
    await expect(
      dataSource.manager.countBy(ConsultationEvent, {
        consultationId: room.consultation.id,
        type: ConsultationEventType.LAWYER_JOINED,
      }),
    ).resolves.toBe(0);

    // Further out than the window, the composer is closed again.
    const later = new Date(Date.now() + (joinEarlyMinutes + 30) * MINUTE_MS);
    await dataSource.manager.update(Consultation, room.consultation.id, {
      startAt: later,
      endAt: new Date(later.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    const closed = await messages.room(asClient(room), room.conversation.slug);
    expect(closed.canSend).toBe(false);
    expect(closed.blockedReason).toBe('no_active_consultation');
    expect(closed.activeConsultation).toBeNull();
  });

  it('prefers the consultation in progress over the next one starting soon', async () => {
    const room = await openRoom();
    const { joinEarlyMinutes } = await settings.get();
    // Two bookings back to back: the running one ends in a few minutes
    // and the next starts exactly then, so it is already inside its early
    // window. They must touch, not overlap — EX_Consultations_lawyer_time
    // refuses an overlap.
    const handover = new Date(Date.now() + (joinEarlyMinutes - 1) * MINUTE_MS);
    await dataSource.manager.update(Consultation, room.consultation.id, {
      startAt: new Date(handover.getTime() - DURATION_MINUTES * MINUTE_MS),
      endAt: handover,
    });
    const current = room.consultation;
    const next = await dataSource.manager.save(
      dataSource.manager.create(Consultation, {
        userId: current.userId,
        lawyerProfileId: current.lawyerProfileId,
        serviceId: current.serviceId,
        conversationId: current.conversationId,
        mode: current.mode,
        channel: current.channel,
        startAt: handover,
        endAt: new Date(handover.getTime() + DURATION_MINUTES * MINUTE_MS),
        respondBy: current.respondBy,
        problemDescription: current.problemDescription,
        serviceName: current.serviceName,
        price: current.price,
        platformFeePercent: current.platformFeePercent,
        standardFeePercent: current.standardFeePercent,
        platformFee: current.platformFee,
        lawyerEarning: current.lawyerEarning,
        status: ConsultationStatus.CONFIRMED,
        settlementStatus: current.settlementStatus,
      }),
    );
    // The running one keeps the room, so a message belongs to the session
    // being paid for right now.
    const open = await messages.room(asClient(room), room.conversation.slug);
    expect(open.activeConsultation?.slug).toBe(room.consultation.slug);
    expect(open.activeConsultation?.hasStarted).toBe(true);
    await dataSource.manager.delete(Consultation, next.id);
  });

  it('only lets them talk while the consultation is in progress', async () => {
    const room = await openRoom();
    await lifecycle.submitSummary(room.lawyer.user.id, room.consultation.slug, {
      summary: 'Đã tư vấn xong.',
      legalBasis: 'Điều 1',
      recommendations: 'Ký hợp đồng.',
    });

    const closed = await messages.room(asClient(room), room.conversation.slug);
    expect(closed.canSend).toBe(false);
    expect(closed.blockedReason).toBe('no_active_consultation');
    await expect(
      messages.send(
        asClient(room),
        room.conversation.slug,
        'Còn một câu nữa',
        randomUUID(),
      ),
    ).rejects.toThrow(BadRequestException);

    // The history stays readable: it is the evidence in a dispute (§7).
    const history = await messages.history(
      asClient(room),
      room.conversation.slug,
      undefined,
      50,
    );
    expect(history.messages).toEqual([]);
  });

  // §4, "Kết thúc": a few minutes past the end to finish the sentence,
  // then the room closes while the outcome is still to come.
  it('keeps the room open for the grace minutes after the end, then closes it', async () => {
    const room = await openRoom();
    const slug = room.conversation.slug;
    const grace = fixtures.settings.roomGraceMinutes;

    const endAt = await expireRoom(room, 1);
    const late = await messages.room(asClient(room), slug);
    expect(late.canSend).toBe(true);
    expect(late.activeConsultation?.closesAt).toEqual(
      new Date(endAt.getTime() + grace * MINUTE_MS),
    );
    await messages.send(asClient(room), slug, 'Cảm ơn luật sư', randomUUID());

    await expireRoom(room, grace + 1);
    for (const viewer of [asClient(room), asLawyer(room)]) {
      const closed = await messages.room(viewer, slug);
      expect(closed).toMatchObject({
        canSend: false,
        blockedReason: 'consultation_ended',
        activeConsultation: null,
        endedConsultation: {
          slug: room.consultation.slug,
          serviceName: room.consultation.serviceName,
        },
        canCall: false,
      });
    }
    await expect(
      messages.send(asLawyer(room), slug, 'Còn một ý', randomUUID()),
    ).rejects.toThrow(BadRequestException);
    // Read-only for both sides: no reacting or unsending either.
    const last = (await messages.history(asLawyer(room), slug, undefined, 1))
      .messages[0];
    await expect(
      messages.react(asLawyer(room), slug, last.id, '👍'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      messages.recall(asClient(room), slug, last.id),
    ).rejects.toThrow(BadRequestException);

    // The cron moves it to awaiting_summary: the room says the same.
    await expect(lifecycle.closeRoom(room.consultation.id)).resolves.toBe(true);
    const awaiting = await messages.room(asLawyer(room), slug);
    expect(awaiting.blockedReason).toBe('consultation_ended');
    expect(awaiting.endedConsultation?.slug).toBe(room.consultation.slug);

    // The outcome can still be sent, and completes the consultation.
    await lifecycle.submitSummary(room.lawyer.user.id, room.consultation.slug, {
      summary: 'Đã tư vấn xong.',
      legalBasis: 'Điều 1',
      recommendations: 'Ký hợp đồng.',
    });
    const done = await messages.room(asClient(room), slug);
    expect(done.blockedReason).toBe('no_active_consultation');
    expect(done.endedConsultation).toBeNull();
  });

  it('closes the composer when the other account is blocked', async () => {
    const room = await openRoom();
    await dataSource.manager.update(User, room.lawyer.user.id, {
      isActive: false,
    });
    const blocked = await messages.room(asClient(room), room.conversation.slug);
    expect(blocked.canSend).toBe(false);
    expect(blocked.blockedReason).toBe('recipient_inactive');
    await dataSource.manager.update(User, room.lawyer.user.id, {
      isActive: true,
    });
  });

  it('reconciles with a cursor nobody else can use', async () => {
    const room = await openRoom();
    for (const text of ['một', 'hai', 'ba']) {
      await messages.send(
        asClient(room),
        room.conversation.slug,
        text,
        randomUUID(),
      );
    }
    const first = await messages.sync(room.client.id, undefined, 2);
    expect(first.messages.map((message) => message.content)).toEqual([
      'ba',
      'hai',
    ]);
    expect(first.nextCursor).not.toBeNull();
    expect(first.messages[0].conversationSlug).toBe(room.conversation.slug);

    const second = await messages.sync(room.client.id, first.nextCursor!, 2);
    expect(second.messages.map((message) => message.content)).toEqual(['một']);
    expect(second.nextCursor).toBeNull();

    // A cursor minted for one account is refused for another.
    await expect(
      messages.sync(room.lawyer.user.id, first.nextCursor!, 2),
    ).rejects.toThrow(BadRequestException);
    await expect(
      messages.sync(room.client.id, 'not-a-cursor', 2),
    ).rejects.toThrow(BadRequestException);
  });

  describe('files in the room (§3.2)', () => {
    it('stores the file, and both sides read it back with a URL', async () => {
      const room = await openRoom();

      const sent = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('Hợp đồng thuê nhà.png')],
        'Anh xem giúp em hợp đồng này',
        randomUUID(),
      );

      expect(sent.type).toBe('file');
      expect(sent.attachments).toHaveLength(1);
      const [attachment] = sent.attachments!;
      // The name survives multer's latin1 decoding.
      expect(attachment.fileName).toBe('Hợp đồng thuê nhà.png');
      expect(attachment.mimeType).toBe('image/png');
      expect(attachment.size).toBe(PNG.length);
      // Served by the backend behind a signed link, never a MinIO URL.
      expect(attachment.url).toContain('/conversations/attachments/raw-file');
      // The caption is the message text, so the inbox has something to
      // preview.
      expect(sent.content).toBe('Anh xem giúp em hợp đồng này');

      // The lawyer reads the same file out of the thread — the AI chat
      // would only let the uploader look back (§3.2).
      const forLawyer = await messages.history(
        asLawyer(room),
        room.conversation.slug,
        undefined,
        10,
      );
      const file = forLawyer.messages.find((message) => message.id === sent.id);
      expect(file?.attachments?.[0].fileName).toBe('Hợp đồng thuê nhà.png');
      expect(file?.mine).toBe(false);

      // And the URL really serves it: the token in it is the access check
      // on the public route.
      const token = new URL(file!.attachments![0].url).searchParams.get(
        'token',
      )!;
      await expect(attachments.contentForToken(token)).resolves.toMatchObject({
        buffer: PNG,
        contentType: 'image/png',
        fileName: 'Hợp đồng thuê nhà.png',
      });
    });

    // Nothing typed, nothing stored as text: the thread shows the file on
    // its own, and the inbox builds its own line out of the attachments.
    it('stores no text when no caption is typed, but the inbox still reads', async () => {
      const room = await openRoom();

      const sent = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('cmnd.png')],
        '',
        randomUUID(),
      );
      expect(sent.content).toBe('');

      // The inbox reads the file by kind, not by the name the sender
      // happened to give it.
      const [thread] = await inboxOf(asClient(room));
      expect(thread.lastMessage?.content).toBe('Đã gửi 1 ảnh');

      const twoFiles = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('mat-truoc.png'), upload('mat-sau.png')],
        '',
        randomUUID(),
      );
      expect(twoFiles.content).toBe('');
      const [withFiles] = await inboxOf(asClient(room));
      expect(withFiles.lastMessage?.content).toBe('Đã gửi 2 ảnh');
    });

    // The same rule as a text message, checked before the upload so a
    // refused file leaves nothing behind.
    it('refuses a file once the consultation is over, storing nothing', async () => {
      const room = await openRoom();
      // The outcome ends the consultation, which shuts the room.
      await lifecycle.submitSummary(
        room.lawyer.user.id,
        room.consultation.slug,
        {
          summary: 'Đã tư vấn xong.',
          legalBasis: 'Điều 1',
          recommendations: 'Ký hợp đồng.',
        },
      );

      await expect(
        messages.sendFile(
          asClient(room),
          room.conversation.slug,
          [upload('muon.png')],
          '',
          randomUUID(),
        ),
      ).rejects.toThrow(BadRequestException);

      // The check runs before the upload, so the thread has no file in it.
      const page = await messages.history(
        asClient(room),
        room.conversation.slug,
        undefined,
        50,
      );
      expect(
        page.messages.filter((message) => message.type === 'file'),
      ).toHaveLength(0);
    });

    it('refuses a file whose bytes are not an allowed type', async () => {
      const room = await openRoom();

      await expect(
        messages.sendFile(
          asClient(room),
          room.conversation.slug,
          [upload('anh.png', Buffer.from('<html>not a png</html>'))],
          '',
          randomUUID(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('carries several files in one message', async () => {
      const room = await openRoom();
      const sent = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('hop-dong.png'), upload('phu-luc.png')],
        'Hai file anh xem giúp em',
        randomUUID(),
      );

      expect(sent.attachments).toHaveLength(2);
      expect(sent.attachments!.map((file) => file.fileName)).toEqual([
        'hop-dong.png',
        'phu-luc.png',
      ]);
      // Each one is served by its own short-lived link.
      expect(new Set(sent.attachments!.map((file) => file.url)).size).toBe(2);
      expect(sent.content).toBe('Hai file anh xem giúp em');
    });

    it('refuses more files than a message may carry', async () => {
      const room = await openRoom();
      await expect(
        messages.sendFile(
          asClient(room),
          room.conversation.slug,
          Array.from({ length: 6 }, (_, index) => upload(`file-${index}.png`)),
          '',
          randomUUID(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    // Sending twice with the same clientMessageId stores one message, so
    // it must not leave a second file either.
    it('hands back the same message when a send is retried', async () => {
      const room = await openRoom();
      const clientMessageId = randomUUID();

      const first = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('mot-lan.png')],
        '',
        clientMessageId,
      );
      const again = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('mot-lan.png')],
        '',
        clientMessageId,
      );

      expect(again.id).toBe(first.id);
      const page = await messages.history(
        asClient(room),
        room.conversation.slug,
        undefined,
        50,
      );
      expect(
        page.messages.filter((message) => message.type === 'file'),
      ).toHaveLength(1);
    });

    it('deletes the file from storage when the message reaches its retention', async () => {
      const room = await openRoom();
      const sent = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('het-han.png')],
        '',
        randomUUID(),
      );
      const stored = await messageModel.findById(sent.id).exec();
      const objectKey = stored!.attachments![0].objectKey;
      await expect(minio.objectExists(objectKey)).resolves.toBe(true);

      await messageModel.updateOne(
        { _id: sent.id },
        { $set: { createdAt: new Date('2000-01-01T00:00:00Z') } },
        { timestamps: false, overwriteImmutable: true },
      );
      await retention.purge(new Date());

      await expect(messageModel.findById(sent.id)).resolves.toBeNull();
      // No file outlives the message that pointed at it (§7).
      await expect(minio.objectExists(objectKey)).resolves.toBe(false);
    });
  });

  it('deletes what was said once its retention is up, keeping the thread', async () => {
    const room = await openRoom();
    const kept = await messages.send(
      asClient(room),
      room.conversation.slug,
      'Tin nhắn còn trong thời hạn lưu',
      randomUUID(),
    );
    const expired = await messages.send(
      asClient(room),
      room.conversation.slug,
      'Tin nhắn đã quá thời hạn lưu',
      randomUUID(),
    );
    // Backdate one of them past the retention. Mongoose makes `createdAt`
    // immutable, so an ordinary update would be dropped without a word —
    // overwriteImmutable is what lets a test travel in time.
    await messageModel.updateOne(
      { _id: expired.id },
      { $set: { createdAt: new Date('2000-01-01T00:00:00Z') } },
      { timestamps: false, overwriteImmutable: true },
    );

    await expect(retention.purge(new Date())).resolves.toBeGreaterThanOrEqual(
      1,
    );
    await expect(messageModel.findById(expired.id)).resolves.toBeNull();
    await expect(messageModel.findById(kept.id)).resolves.not.toBeNull();
    // The thread itself stays: it is the record of who advised whom (§7).
    await expect(
      dataSource.manager.findOneBy(Conversation, {
        id: room.conversation.id,
      }),
    ).resolves.not.toBeNull();
  });

  it('cancels and refunds a consultation the lawyer never joined', async () => {
    const room = await openRoom();
    const before = await fixtures.balanceOf(room.client.id);
    // Move the booked time into the past, the way the other cron specs do.
    await expireRoom(room);

    const due = await scheduler.findDue('noShow', new Date());
    expect(due).toContain(room.consultation.id);
    await expect(lifecycle.cancelNoShow(room.consultation.id)).resolves.toBe(
      true,
    );

    const after = await dataSource.manager.findOneByOrFail(Consultation, {
      id: room.consultation.id,
    });
    expect(after.status).toBe(ConsultationStatus.CANCELLED);
    await expect(fixtures.balanceOf(room.client.id)).resolves.toBe(
      before + room.consultation.price,
    );
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: room.lawyer.profile.id,
    });
    expect(profile.noShowCount).toBe(1);
  });

  // §4, "Vắng mặt": warned a few minutes before the client may cancel,
  // then the client may, with a full refund that counts as a no-show.
  it('warns an absent lawyer, then lets the client cancel with a refund', async () => {
    const room = await openRoom();
    const id = room.consultation.id;
    const { noShowCancelMinutes } = await settings.get();
    const before = await fixtures.balanceOf(room.client.id);
    const startedAgo = async (minutes: number) => {
      const startAt = new Date(Date.now() - minutes * MINUTE_MS);
      await dataSource.manager.update(Consultation, id, {
        startAt,
        endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
      });
    };
    const due = async (task: 'remindAbsentLawyer' | 'offerAbsenceCancel') =>
      (await scheduler.findDue(task, new Date())).includes(id);
    const typesOf = async (userId: number) =>
      (await dataSource.manager.findBy(Notification, { userId })).map(
        (row) => row.type,
      );

    await startedAgo(noShowCancelMinutes - 4);
    expect(await due('remindAbsentLawyer')).toBe(true);
    expect(await due('offerAbsenceCancel')).toBe(false);
    await expect(lifecycle.remindAbsentLawyer(id)).resolves.toBe(true);
    await expect(lifecycle.remindAbsentLawyer(id)).resolves.toBe(false);
    expect(await typesOf(room.lawyer.user.id)).toContain(
      NotificationType.CONSULTATION_ABSENCE_REMINDER,
    );
    // Too soon for the client.
    await expect(
      lifecycle.cancelForAbsence(room.client.id, room.consultation.slug),
    ).rejects.toThrow(ConflictException);
    expect(
      (
        await consultations.findOneForClient(
          room.client.id,
          room.consultation.slug,
        )
      ).attendance,
    ).toMatchObject({ lawyerPresent: false, canCancel: false });

    await startedAgo(noShowCancelMinutes + 1);
    expect(await due('offerAbsenceCancel')).toBe(true);
    await expect(lifecycle.offerAbsenceCancel(id)).resolves.toBe(true);
    expect(await typesOf(room.client.id)).toContain(
      NotificationType.CONSULTATION_ABSENCE_CANCELLABLE,
    );
    expect(
      (
        await consultations.findOneForClient(
          room.client.id,
          room.consultation.slug,
        )
      ).attendance,
    ).toMatchObject({ lawyerPresent: false, canCancel: true });

    await lifecycle.cancelForAbsence(room.client.id, room.consultation.slug);
    const view = await consultations.findOneForClient(
      room.client.id,
      room.consultation.slug,
    );
    expect(view).toMatchObject({
      status: ConsultationStatus.CANCELLED,
      settlementStatus: 'refunded',
      lawyerNoShow: true,
      cancelledBy: null,
      attendance: null,
    });
    await expect(fixtures.balanceOf(room.client.id)).resolves.toBe(
      before + room.consultation.price,
    );
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: room.lawyer.profile.id,
    });
    expect(profile.noShowCount).toBe(1);
    // A second press changes nothing.
    await expect(
      lifecycle.cancelForAbsence(room.client.id, room.consultation.slug),
    ).rejects.toThrow(ConflictException);
  });

  it('lets no client cancel once the lawyer has written', async () => {
    const room = await openRoom();
    const { noShowCancelMinutes } = await settings.get();
    const startAt = new Date(
      Date.now() - (noShowCancelMinutes + 1) * MINUTE_MS,
    );
    await dataSource.manager.update(Consultation, room.consultation.id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await messages.send(
      asLawyer(room),
      room.conversation.slug,
      'Xin lỗi tôi vào muộn.',
      randomUUID(),
    );
    expect(
      await scheduler.findDue('offerAbsenceCancel', new Date()),
    ).not.toContain(room.consultation.id);
    await expect(
      lifecycle.cancelForAbsence(room.client.id, room.consultation.slug),
    ).rejects.toThrow(ConflictException);
  });

  it('leaves a consultation alone once the lawyer has joined', async () => {
    const room = await openRoom();
    await messages.send(
      asLawyer(room),
      room.conversation.slug,
      'Chào anh, tôi sẵn sàng.',
      randomUUID(),
    );
    await expireRoom(room);

    const due = await scheduler.findDue('noShow', new Date());
    expect(due).not.toContain(room.consultation.id);
    await expect(lifecycle.cancelNoShow(room.consultation.id)).resolves.toBe(
      false,
    );
  });
  describe('replies, reactions, unsending and voice (§3.2)', () => {
    // An Ogg page header is all the signature check reads.
    const OGG = Buffer.from('4f676753000200000000', 'hex');
    const voice = (buffer = OGG): Express.Multer.File =>
      ({
        buffer,
        originalname: 'voice.ogg',
        size: buffer.length,
        mimetype: 'audio/ogg',
      }) as Express.Multer.File;

    it('quotes the message replied to, and refuses one from another thread', async () => {
      const room = await openRoom();
      const original = await messages.send(
        asClient(room),
        room.conversation.slug,
        'Hợp đồng thuê nhà có cần công chứng không?',
        randomUUID(),
      );
      const reply = await messages.send(
        asLawyer(room),
        room.conversation.slug,
        'Có, nếu thời hạn từ 6 tháng trở lên.',
        randomUUID(),
        original.id,
      );
      expect(reply.replyTo).toEqual({
        messageId: original.id,
        mine: false,
        excerpt: 'Hợp đồng thuê nhà có cần công chứng không?',
        hasAttachments: false,
        type: 'text',
        recalled: false,
      });
      // The client sees the same quote as their own message.
      const forClient = await messages.history(
        asClient(room),
        room.conversation.slug,
        undefined,
        10,
      );
      expect(
        forClient.messages.find((message) => message.id === reply.id)?.replyTo
          ?.mine,
      ).toBe(true);

      const elsewhere = await openRoom();
      const stranger = await messages.send(
        asClient(elsewhere),
        elsewhere.conversation.slug,
        'Tin của phòng khác',
        randomUUID(),
      );
      await expect(
        messages.send(
          asLawyer(room),
          room.conversation.slug,
          'Trả lời nhầm phòng',
          randomUUID(),
          stranger.id,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('keeps one reaction per person, replaces and removes it, and wakes the other side', async () => {
      const room = await openRoom();
      const sent = await messages.send(
        asClient(room),
        room.conversation.slug,
        'Cảm ơn luật sư',
        randomUUID(),
      );
      // Delivered: the hint of the message itself is done.
      await messageModel.updateOne(
        { _id: sent.id },
        { $set: { 'notify.state': 'published' } },
      );

      const liked = await messages.react(
        asLawyer(room),
        room.conversation.slug,
        sent.id,
        '👍',
      );
      expect(liked.reactions).toEqual([{ emoji: '👍', mine: true }]);
      // The lawyer reacted to the client's message: the knock goes to the
      // client, who is the message's sender, not its recipient.
      const stored = await messageModel.findById(sent.id).lean();
      expect(stored?.notify.state).toBe('pending');
      expect(stored?.notify.targetUserId).toBe(room.client.id);

      const replaced = await messages.react(
        asLawyer(room),
        room.conversation.slug,
        sent.id,
        '❤️',
      );
      expect(replaced.reactions).toEqual([{ emoji: '❤️', mine: true }]);
      const both = await messages.react(
        asClient(room),
        room.conversation.slug,
        sent.id,
        '🙏',
      );
      expect(both.reactions).toEqual([
        { emoji: '❤️', mine: false },
        { emoji: '🙏', mine: true },
      ]);
      const removed = await messages.react(
        asLawyer(room),
        room.conversation.slug,
        sent.id,
        null,
      );
      expect(removed.reactions).toEqual([{ emoji: '🙏', mine: false }]);

      await expect(
        messages.react(asLawyer(room), room.conversation.slug, sent.id, '🔥'),
      ).rejects.toThrow(BadRequestException);
      const outsider = await openRoom();
      await expect(
        messages.react(
          asClient(outsider),
          room.conversation.slug,
          sent.id,
          '👍',
        ),
      ).rejects.toThrow();
    });

    it('reports what changed after a moment, for a room scrolled up past the newest page', async () => {
      const room = await openRoom();
      const old = await messages.send(
        asClient(room),
        room.conversation.slug,
        'Tin cũ',
        randomUUID(),
      );
      const since = old.changedAt;
      await new Promise((resolve) => setTimeout(resolve, 5));
      await messages.react(
        asLawyer(room),
        room.conversation.slug,
        old.id,
        '😮',
      );
      const changed = await messages.changes(
        asClient(room),
        room.conversation.slug,
        since,
        10,
      );
      expect(changed.messages.map((message) => message.id)).toEqual([old.id]);
      expect(changed.messages[0].reactions).toEqual([
        { emoji: '😮', mine: false },
      ]);
    });

    it('unsends my own message for both sides but keeps it for the admin', async () => {
      const room = await openRoom();
      const sent = await messages.sendFile(
        asClient(room),
        room.conversation.slug,
        [upload('ảnh nhầm.png')],
        'Gửi nhầm',
        randomUUID(),
      );
      const quoted = await messages.send(
        asLawyer(room),
        room.conversation.slug,
        'Ảnh gì vậy?',
        randomUUID(),
        sent.id,
      );
      const token = new URL(sent.attachments![0].url).searchParams.get(
        'token',
      )!;

      // Only the sender may take it back.
      await expect(
        messages.recall(asLawyer(room), room.conversation.slug, sent.id),
      ).rejects.toThrow(ForbiddenException);

      const recalled = await messages.recall(
        asClient(room),
        room.conversation.slug,
        sent.id,
      );
      expect(recalled).toMatchObject({
        recalled: true,
        content: '',
        attachments: null,
        reactions: [],
      });

      const forLawyer = await messages.history(
        asLawyer(room),
        room.conversation.slug,
        undefined,
        10,
      );
      const seen = forLawyer.messages.find((message) => message.id === sent.id);
      expect(seen).toMatchObject({ recalled: true, content: '' });
      // The quote of it stops showing what was taken back.
      const reply = forLawyer.messages.find(
        (message) => message.id === quoted.id,
      );
      expect(reply?.replyTo).toMatchObject({ recalled: true, excerpt: '' });
      // Its file stops being served, even on a link minted before.
      await expect(attachments.contentForToken(token)).rejects.toThrow(
        ForbiddenException,
      );
      // The inbox says so too.
      const [thread] = (await inboxOf(asLawyer(room))).filter(
        (candidate) => candidate.conversationSlug === room.conversation.slug,
      );
      expect(thread.lastMessage?.content).toBe('Ảnh gì vậy?');
      // Nobody can answer or react to it any more.
      await expect(
        messages.react(asLawyer(room), room.conversation.slug, sent.id, '👍'),
      ).rejects.toThrow(BadRequestException);

      // The record keeps everything for a dispute.
      const stored = await messageModel.findById(sent.id).lean();
      expect(stored?.content).toBe('Gửi nhầm');
      expect(stored?.attachments).toHaveLength(1);
      expect(stored?.recalledAt).toBeInstanceOf(Date);
    });

    it('refuses to unsend once the window has passed', async () => {
      const room = await openRoom();
      const sent = await messages.send(
        asClient(room),
        room.conversation.slug,
        'Tin hôm qua',
        randomUUID(),
      );
      // Straight on the collection: Mongoose keeps createdAt immutable.
      await messageModel.collection.updateOne(
        { _id: new Types.ObjectId(sent.id) },
        { $set: { createdAt: new Date(Date.now() - 25 * 3_600_000) } },
      );
      await expect(
        messages.recall(asClient(room), room.conversation.slug, sent.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('sends a voice message with its length, and refuses what is not audio', async () => {
      const room = await openRoom();
      const sent = await messages.sendVoice(
        asClient(room),
        room.conversation.slug,
        voice(),
        4200,
        randomUUID(),
      );
      expect(sent.type).toBe('voice');
      expect(sent.content).toBe('');
      expect(sent.attachments).toHaveLength(1);
      expect(sent.attachments![0]).toMatchObject({
        mimeType: 'audio/ogg',
        durationMs: 4200,
        // Sent without one: older clients draw their own bars.
        waveform: null,
      });
      const [thread] = (await inboxOf(asLawyer(room))).filter(
        (candidate) => candidate.conversationSlug === room.conversation.slug,
      );
      expect(thread.lastMessage?.content).toBe('Tin nhắn thoại');

      await expect(
        messages.sendVoice(
          asClient(room),
          room.conversation.slug,
          voice(PNG),
          1000,
          randomUUID(),
        ),
      ).rejects.toThrow(BadRequestException);
      await expect(
        messages.sendVoice(
          asClient(room),
          room.conversation.slug,
          voice(),
          10 * 60_000,
          randomUUID(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('keeps the waveform the recorder heard, and refuses a malformed one', async () => {
      const room = await openRoom();
      const sent = await messages.sendVoice(
        asClient(room),
        room.conversation.slug,
        voice(),
        3000,
        randomUUID(),
        null,
        '0,12,57,100,33',
      );
      expect(sent.attachments![0].waveform).toEqual([0, 12, 57, 100, 33]);
      // The other side reads the same bars from the thread.
      const page = await messages.history(
        asLawyer(room),
        room.conversation.slug,
        undefined,
        20,
      );
      expect(
        page.messages.find((m) => m.id === sent.id)?.attachments?.[0].waveform,
      ).toEqual([0, 12, 57, 100, 33]);

      for (const bad of [
        '101',
        '1,,2',
        'a,b',
        '-1',
        Array(65).fill(5).join(','),
      ]) {
        await expect(
          messages.sendVoice(
            asClient(room),
            room.conversation.slug,
            voice(),
            3000,
            randomUUID(),
            null,
            bad,
          ),
        ).rejects.toThrow(BadRequestException);
      }
    });

    it('shows the admin the original, the quote and the reactions of an unsent message', async () => {
      const room = await openRoom();
      const first = await messages.send(
        asClient(room),
        room.conversation.slug,
        'Nội dung gốc',
        randomUUID(),
      );
      await messages.react(
        asLawyer(room),
        room.conversation.slug,
        first.id,
        '👍',
      );
      const reply = await messages.send(
        asLawyer(room),
        room.conversation.slug,
        'Đã nhận',
        randomUUID(),
        first.id,
      );
      await messages.recall(asClient(room), room.conversation.slug, first.id);
      // Past its time with no outcome: the admin may read it (§7).
      await expireRoom(room);
      const transcript = await consultations.findTranscriptForAdmin(
        room.consultation.slug,
      );
      const original = transcript.find((message) => message.id === first.id);
      expect(original).toMatchObject({
        content: 'Nội dung gốc',
        reactions: [{ emoji: '👍', by: 'lawyer' }],
      });
      expect(original?.recalledAt).toBeInstanceOf(Date);
      expect(
        transcript.find((message) => message.id === reply.id)?.replyTo,
      ).toMatchObject({ sender: 'client', excerpt: 'Nội dung gốc' });
    });
  });
});
