import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from 'src/global/globalEnum';
import { CallMessageService } from 'src/modules/consultation-call/call-message.service';
import { ConsultationCallModule } from 'src/modules/consultation-call/consultation-call.module';
import { ConsultationCallService } from 'src/modules/consultation-call/consultation-call.service';
import {
  CALL_RING_SECONDS,
  CLIENT_UID,
  LAWYER_UID,
} from 'src/modules/consultation-call/consultation-call.rules';
import { ConsultationCallSession } from 'src/modules/consultation-call/entities/consultation-call-session.entity';
import {
  CallEndReason,
  CallOutcome,
} from 'src/modules/consultation-call/enums/call.enums';
import { ConsultationMessagesModule } from 'src/modules/consultation-messages/consultation-messages.module';
import {
  ConsultationMessagesService,
  MessageView,
} from 'src/modules/consultation-messages/consultation-messages.service';
import { ConsultationMessage } from 'src/modules/consultation-messages/schemas/consultation-message.schema';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { ConsultationEvent } from 'src/modules/consultation/entities/consultation-event.entity';
import {
  ConsultationChannel,
  ConsultationEventType,
  ConsultationStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { Conversation } from 'src/modules/conversation/entities/conversation.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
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

// A token is pure signing — nothing is sent to Agora — so a 32-hex pair
// is enough to exercise the whole call flow (phase2-data-model.md §4,
// "Kiểm tới đâu được"). Set before the module is built, because
// ConfigModule keeps what is already in process.env.
//
// AGORA_CUSTOMER_ID / _SECRET stay unset on purpose: hints are then not
// available and ringing is skipped, which is also how the local stack
// runs.
process.env.AGORA_ENABLED = 'true';
process.env.AGORA_APP_ID = 'a'.repeat(32);
process.env.AGORA_APP_CERTIFICATE = 'b'.repeat(32);

// Calls inside a consultation against the real stack (backend/.env,
// migrations applied).
//
//   npm run test:e2e -- consultation-call
describe('ConsultationCallService (database)', () => {
  // ConsultationMessagesModule comes along so the spec can check what the
  // chat room tells the other side about a call — that is how they hear
  // the phone ring.
  const fixtures = new ConsultationFixtures('call-test', [
    ConsultationCallModule,
    ConsultationMessagesModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let calls: ConsultationCallService;
  let messages: ConsultationMessagesService;
  let callMessages: CallMessageService;
  let messageModel: Model<ConsultationMessage>;
  // Mongo has no cascade from Postgres: the threads whose call messages
  // this spec has to clear.
  const conversationIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    calls = fixtures.moduleRef.get(ConsultationCallService);
    messages = fixtures.moduleRef.get(ConsultationMessagesService);
    callMessages = fixtures.moduleRef.get(CallMessageService);
    messageModel = fixtures.moduleRef.get<Model<ConsultationMessage>>(
      getModelToken(ConsultationMessage.name),
    );
  });

  afterAll(async () => {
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

  // A consultation hired as a call and taken all the way to in_progress,
  // the only state a call is allowed in (§4). `channel` is what the client
  // picked when booking; the service only has to allow it (§3.1).
  async function openRoom(channel = ConsultationChannel.CALL): Promise<Room> {
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const lawyer = await fixtures.createLawyer(
      {},
      { allowsCall: channel === ConsultationChannel.CALL },
    );
    const booked = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      channel,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn qua điện thoại.',
    });
    const consultation = await dataSource.manager.findOneByOrFail(
      Consultation,
      { slug: booked.slug },
    );
    await lifecycle.accept(lawyer.user.id, consultation.slug);
    // Move the booked hour to right now, the way the other cron specs do.
    const startAt = new Date(Date.now() - MINUTE_MS);
    await dataSource.manager.update(Consultation, consultation.id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(consultation.id);
    conversationIds.push(consultation.conversationId!);
    return {
      client,
      lawyer,
      consultation: await dataSource.manager.findOneByOrFail(Consultation, {
        id: consultation.id,
      }),
      conversation: await dataSource.manager.findOneByOrFail(Conversation, {
        id: consultation.conversationId!,
      }),
    };
  }

  const asClient = (room: Room) => ({
    userId: room.client.id,
    isLawyer: false,
  });
  const asLawyer = (room: Room) => ({
    userId: room.lawyer.user.id,
    isLawyer: true,
  });

  const callOf = (room: Room) =>
    dataSource.manager.findOneOrFail(ConsultationCallSession, {
      where: { consultationId: room.consultation.id },
      order: { id: 'DESC' },
    });

  const eventTypes = async (room: Room) =>
    (
      await dataSource.manager.find(ConsultationEvent, {
        where: { consultationId: room.consultation.id },
        order: { id: 'ASC' },
      })
    ).map((event) => event.type);

  const missedCalls = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: { userId, type: NotificationType.CALL_MISSED },
    });

  it('rings the other side and records who picked up', async () => {
    const room = await openRoom();
    const calling = await calls.join(asClient(room), room.consultation.slug);
    expect(calling.mine).toBe(true);
    expect(calling.answeredAt).toBeNull();
    expect(calling.uid).toBe(CLIENT_UID);
    expect(calling.token).not.toHaveLength(0);
    expect(calling.roomId).toBe((await callOf(room)).roomId);
    expect(calling.ringingUntil.getTime()).toBe(
      calling.startedAt.getTime() + CALL_RING_SECONDS * 1000,
    );

    // The lawyer learns about it from the room they already poll.
    const ringing = await messages.room(asLawyer(room), room.conversation.slug);
    expect(ringing.canCall).toBe(true);
    expect(ringing.callBlockedReason).toBeNull();
    expect(ringing.activeCall).toMatchObject({
      callId: calling.callId,
      mine: false,
      answeredAt: null,
    });

    const answering = await calls.join(asLawyer(room), room.consultation.slug);
    expect(answering.callId).toBe(calling.callId);
    expect(answering.uid).toBe(LAWYER_UID);
    expect(answering.answeredAt).not.toBeNull();
    expect(await eventTypes(room)).toEqual([
      ConsultationEventType.STATUS_CHANGED,
      ConsultationEventType.STATUS_CHANGED,
      ConsultationEventType.STATUS_CHANGED,
      ConsultationEventType.CALL_STARTED,
      // Picking up is the lawyer turning up (§4, "Vắng mặt").
      ConsultationEventType.LAWYER_JOINED,
      ConsultationEventType.CALL_ANSWERED,
    ]);
  });

  // The ring has to reach whoever is called wherever they are, not only
  // in the room — so it is also findable from the person alone.
  it('finds the open call from the person, not just from the room', async () => {
    const room = await openRoom();
    expect(await messages.currentCall(asLawyer(room))).toBeNull();

    const calling = await calls.join(asClient(room), room.consultation.slug);
    const ringing = await messages.currentCall(asLawyer(room));
    expect(ringing).toMatchObject({
      conversationSlug: room.conversation.slug,
      consultationSlug: room.consultation.slug,
      serviceName: room.consultation.serviceName,
      call: { callId: calling.callId, mine: false, answeredAt: null },
    });
    expect(ringing?.otherParty.name).toBe(room.client.name);
    // The caller's own side of the same call says it is theirs, so their
    // screen does not ring at them.
    expect((await messages.currentCall(asClient(room)))?.call.mine).toBe(true);

    // A call that is over is not a call: nothing left to ring about.
    await calls.end(asClient(room), room.consultation.slug);
    expect(await messages.currentCall(asLawyer(room))).toBeNull();
  });

  it('keeps one open call however many times either side joins', async () => {
    const room = await openRoom();
    const first = await calls.join(asClient(room), room.consultation.slug);
    // Reloading the tab, and the lawyer answering, both land on the same
    // call — the partial unique index allows no second one.
    const again = await calls.join(asClient(room), room.consultation.slug);
    const answered = await calls.join(asLawyer(room), room.consultation.slug);
    expect(again.callId).toBe(first.callId);
    expect(answered.callId).toBe(first.callId);
    expect(
      await dataSource.manager.count(ConsultationCallSession, {
        where: { consultationId: room.consultation.id },
      }),
    ).toBe(1);

    // Once it is over, calling again is a new call.
    await calls.end(asClient(room), room.consultation.slug);
    const second = await calls.join(asLawyer(room), room.consultation.slug);
    expect(second.callId).not.toBe(first.callId);
  });

  it('counts how long they talked when a call is hung up', async () => {
    const room = await openRoom();
    await calls.join(asClient(room), room.consultation.slug);
    await calls.join(asLawyer(room), room.consultation.slug);
    await calls.end(asLawyer(room), room.consultation.slug);

    const call = await callOf(room);
    expect(call.endReason).toBe(CallEndReason.HUNG_UP);
    expect(call.endedById).toBe(room.lawyer.user.id);
    expect(call.durationSeconds).toBeGreaterThanOrEqual(0);
    expect(await eventTypes(room)).toContain(ConsultationEventType.CALL_ENDED);
    // A finished call is nobody's missed call.
    expect(await missedCalls(room.client.id)).toHaveLength(0);
    expect(await missedCalls(room.lawyer.user.id)).toHaveLength(0);
    // The room is quiet again.
    const after = await messages.room(asClient(room), room.conversation.slug);
    expect(after.activeCall).toBeNull();
  });

  it('tells a refusal from the caller giving up, and bells only the missed one', async () => {
    const declined = await openRoom();
    await calls.join(asClient(declined), declined.consultation.slug);
    // The callee refuses while it rings: they know, so no bell.
    await calls.end(asLawyer(declined), declined.consultation.slug);
    expect((await callOf(declined)).endReason).toBe(CallEndReason.DECLINED);
    expect((await callOf(declined)).durationSeconds).toBe(0);
    expect(await missedCalls(declined.lawyer.user.id)).toHaveLength(0);

    const given = await openRoom();
    await calls.join(asClient(given), given.consultation.slug);
    // The caller gives up while it rings: the callee gets a missed call.
    await calls.end(asClient(given), given.consultation.slug);
    expect((await callOf(given)).endReason).toBe(CallEndReason.CANCELLED);
    const bells = await missedCalls(given.lawyer.user.id);
    expect(bells).toHaveLength(1);
    expect(bells[0].data).toMatchObject({
      // Calling back lives in the room, so the bell goes straight there.
      conversationSlug: given.conversation.slug,
      consultationSlug: given.consultation.slug,
      name: given.client.name,
    });
  });

  it('ignores a hang-up when there is nothing on the line', async () => {
    const room = await openRoom();
    await expect(
      calls.end(asClient(room), room.consultation.slug),
    ).resolves.toBeUndefined();
  });

  it('closes a call nobody answered, and bells the one who missed it', async () => {
    const room = await openRoom();
    const calling = await calls.join(asLawyer(room), room.consultation.slug);
    // A tab that went away while ringing: nobody sends the hang-up, so
    // only the sweep can close it.
    await dataSource.manager.update(ConsultationCallSession, calling.callId, {
      startedAt: new Date(Date.now() - (CALL_RING_SECONDS + 5) * 1000),
    });
    await calls.sweep();

    const call = await callOf(room);
    expect(call.endReason).toBe(CallEndReason.NO_ANSWER);
    // Closed by the cron, so nobody is recorded as having ended it.
    expect(call.endedById).toBeNull();
    expect(call.durationSeconds).toBe(0);
    const bells = await missedCalls(room.client.id);
    expect(bells).toHaveLength(1);
    // The sweep loads the consultation without its thread, so the slug
    // has to be read on the way out — otherwise this bell would be the
    // one that leads nowhere.
    expect(bells[0].data.conversationSlug).toBe(room.conversation.slug);
  });

  it('closes a call left open by a consultation that is over', async () => {
    const room = await openRoom();
    await calls.join(asClient(room), room.consultation.slug);
    await calls.join(asLawyer(room), room.consultation.slug);
    // Both tabs closed mid-call and the consultation moved on.
    await dataSource.manager.update(Consultation, room.consultation.id, {
      status: ConsultationStatus.COMPLETED,
    });
    await calls.sweep();

    const call = await callOf(room);
    expect(call.endReason).toBe(CallEndReason.SESSION_ENDED);
    expect(call.endedAt).not.toBeNull();
    // Nobody failed to pick up, so no bell.
    expect(await missedCalls(room.client.id)).toHaveLength(0);
    expect(await missedCalls(room.lawyer.user.id)).toHaveLength(0);
  });

  // Calls close with the room, roomGraceMinutes after the end (§4, "Kết
  // thúc"): one going on in the grace minutes carries on, then is cut.
  it('ends a call when the room closes, and lets none start after', async () => {
    const room = await openRoom();
    const grace = fixtures.settings.roomGraceMinutes;
    const endAgo = async (minutes: number) => {
      const endAt = new Date(Date.now() - minutes * MINUTE_MS);
      await dataSource.manager.update(Consultation, room.consultation.id, {
        startAt: new Date(endAt.getTime() - DURATION_MINUTES * MINUTE_MS),
        endAt,
      });
    };

    await endAgo(1);
    await calls.join(asClient(room), room.consultation.slug);
    await calls.join(asLawyer(room), room.consultation.slug);
    await calls.sweep();
    expect((await callOf(room)).endedAt).toBeNull();

    await endAgo(grace + 1);
    await calls.sweep();
    const call = await callOf(room);
    expect(call.endReason).toBe(CallEndReason.SESSION_ENDED);
    expect(call.durationSeconds).not.toBeNull();
    await expect(
      calls.join(asClient(room), room.consultation.slug),
    ).rejects.toThrow(ConflictException);
  });

  // §4, "Vắng mặt": a call the lawyer makes (answered or not) or answers is
  // them turning up; one the client makes and nobody answers is not.
  it('counts the lawyer calling or picking up as turning up', async () => {
    const presence = (room: Room) =>
      dataSource.manager.countBy(ConsultationEvent, {
        consultationId: room.consultation.id,
        type: ConsultationEventType.LAWYER_JOINED,
      });

    const ringing = await openRoom();
    await calls.join(asClient(ringing), ringing.consultation.slug);
    await expect(presence(ringing)).resolves.toBe(0);
    await calls.join(asLawyer(ringing), ringing.consultation.slug);
    await expect(presence(ringing)).resolves.toBe(1);

    const calling = await openRoom();
    await calls.join(asLawyer(calling), calling.consultation.slug);
    await calls.end(asLawyer(calling), calling.consultation.slug);
    await calls.join(asLawyer(calling), calling.consultation.slug);
    await expect(presence(calling)).resolves.toBe(1);
  });

  it('leaves a call that is really happening alone', async () => {
    const room = await openRoom();
    const calling = await calls.join(asClient(room), room.consultation.slug);
    await calls.join(asLawyer(room), room.consultation.slug);
    await calls.sweep();
    expect((await callOf(room)).endedAt).toBeNull();
    // Still ringing, still within the window: also left alone.
    const second = await openRoom();
    await calls.join(asClient(second), second.consultation.slug);
    await calls.sweep();
    expect((await callOf(second)).endedAt).toBeNull();
    expect(calling.callId).not.toBe((await callOf(second)).id);
  });

  // A closed call becomes a line of the chat thread (§4, "Cuộc gọi trong
  // luồng tin"): the caller's message, worded by each side for itself.
  describe('in the chat thread', () => {
    const lastLine = async (
      room: Room,
      as: (room: Room) => { userId: number; isLawyer: boolean },
    ): Promise<MessageView> =>
      (await messages.history(as(room), room.conversation.slug, undefined, 1))
        .messages[0];
    const inboxLine = async (
      room: Room,
      as: (room: Room) => { userId: number; isLawyer: boolean },
    ) =>
      (await messages.inboxPage(as(room))).threads.find(
        (thread) => thread.conversationSlug === room.conversation.slug,
      )!;

    it('records an answered call with how long it lasted', async () => {
      const room = await openRoom();
      await calls.join(asClient(room), room.consultation.slug);
      await calls.join(asLawyer(room), room.consultation.slug);
      // Answered a minute and a half ago.
      await dataSource.manager.update(
        ConsultationCallSession,
        (await callOf(room)).id,
        { answeredAt: new Date(Date.now() - 90_000) },
      );
      await calls.end(asLawyer(room), room.consultation.slug);

      const caller = await lastLine(room, asClient);
      expect(caller.type).toBe('call');
      expect(caller.mine).toBe(true);
      expect(caller.call).toEqual({
        outcome: CallOutcome.ANSWERED,
        durationSeconds: 90,
      });
      const callee = await lastLine(room, asLawyer);
      expect(callee.id).toBe(caller.id);
      expect(callee.mine).toBe(false);
      // Both were there: nothing unread.
      expect(callee.readAt).not.toBeNull();
      expect((await inboxLine(room, asLawyer)).unreadCount).toBe(0);
      expect((await inboxLine(room, asLawyer)).lastMessage?.content).toBe(
        'Cuộc gọi · 1 phút 30 giây',
      );
    });

    it('leaves a missed call unread for the one who missed it', async () => {
      const room = await openRoom();
      await calls.join(asClient(room), room.consultation.slug);
      // The client gives up before the lawyer picks up.
      await calls.end(asClient(room), room.consultation.slug);

      const callee = await lastLine(room, asLawyer);
      expect(callee.call).toEqual({
        outcome: CallOutcome.MISSED,
        durationSeconds: 0,
      });
      expect(callee.readAt).toBeNull();
      const lawyerInbox = await inboxLine(room, asLawyer);
      expect(lawyerInbox.unreadCount).toBe(1);
      expect(lawyerInbox.lastMessage?.content).toBe('Cuộc gọi nhỡ');
      expect((await inboxLine(room, asClient)).lastMessage?.content).toBe(
        'Không có người trả lời',
      );
    });

    it('words a refusal for each side', async () => {
      const room = await openRoom();
      await calls.join(asLawyer(room), room.consultation.slug);
      await calls.end(asClient(room), room.consultation.slug);

      expect((await lastLine(room, asClient)).call?.outcome).toBe(
        CallOutcome.DECLINED,
      );
      expect((await inboxLine(room, asClient)).lastMessage?.content).toBe(
        'Bạn đã từ chối cuộc gọi',
      );
      expect((await inboxLine(room, asLawyer)).lastMessage?.content).toBe(
        'Cuộc gọi bị từ chối',
      );
    });

    it('writes a call closed by the sweep once, however often it runs', async () => {
      const room = await openRoom();
      const calling = await calls.join(asLawyer(room), room.consultation.slug);
      await dataSource.manager.update(ConsultationCallSession, calling.callId, {
        startedAt: new Date(Date.now() - (CALL_RING_SECONDS + 5) * 1000),
      });
      await calls.sweep();
      await calls.sweep();
      // A retry of the same write keeps the one line.
      const call = await callOf(room);
      await callMessages.record({
        callId: call.id,
        conversationId: room.conversation.id,
        consultationId: room.consultation.id,
        callerId: call.startedById,
        calleeId: room.client.id,
        outcome: CallOutcome.MISSED,
        durationSeconds: 0,
        endedAt: call.endedAt!,
      });

      const lines = await messageModel.find({
        conversationId: room.conversation.id,
        type: 'call',
      });
      expect(lines).toHaveLength(1);
      expect(lines[0].senderId).toBe(room.lawyer.user.id);
      expect(lines[0].recipientId).toBe(room.client.id);
      expect((await lastLine(room, asClient)).call?.outcome).toBe(
        CallOutcome.MISSED,
      );
    });

    it('cannot be replied to, reacted to or unsent', async () => {
      const room = await openRoom();
      await calls.join(asClient(room), room.consultation.slug);
      await calls.end(asClient(room), room.consultation.slug);
      const line = await lastLine(room, asClient);

      await expect(
        messages.react(asLawyer(room), room.conversation.slug, line.id, '👍'),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        messages.recall(asClient(room), room.conversation.slug, line.id),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        messages.send(
          asLawyer(room),
          room.conversation.slug,
          'Em gọi lại sau nhé',
          `reply-${line.id}`,
          line.id,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // §3.1: the service only says whether a call is on offer; what was
  // actually hired is the client's choice, and the room follows that.
  it('refuses to hire a call from a service that does not offer one', async () => {
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const lawyer = await fixtures.createLawyer({}, { allowsCall: false });
    await expect(
      booking.bookScheduled(client.id, {
        serviceId: lawyer.service.id,
        channel: ConsultationChannel.CALL,
        startAt: lawyer.startAt.toISOString(),
        problemDescription: 'Tôi muốn gọi điện.',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lets a client hire a call-capable service as chat only', async () => {
    const client = await fixtures.createUser(Role.USER, BALANCE);
    // The service offers calls...
    const lawyer = await fixtures.createLawyer({}, { allowsCall: true });
    const booked = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      // ...but this client only wants to write.
      channel: ConsultationChannel.CHAT,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi chỉ cần nhắn tin.',
    });
    const consultation = await dataSource.manager.findOneByOrFail(
      Consultation,
      { slug: booked.slug },
    );
    expect(consultation.channel).toBe(ConsultationChannel.CHAT);
    await expect(
      calls.join({ userId: client.id, isLawyer: false }, consultation.slug),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses a consultation that was hired as chat', async () => {
    const room = await openRoom(ConsultationChannel.CHAT);
    await expect(
      calls.join(asClient(room), room.consultation.slug),
    ).rejects.toThrow(BadRequestException);
    const chatOnly = await messages.room(
      asClient(room),
      room.conversation.slug,
    );
    expect(chatOnly.canCall).toBe(false);
    expect(chatOnly.callBlockedReason).toBe('not_a_call_service');
    // Talking is unaffected.
    expect(chatOnly.canSend).toBe(true);
  });

  it('refuses a call once the consultation is no longer running', async () => {
    const room = await openRoom();
    await dataSource.manager.update(Consultation, room.consultation.id, {
      status: ConsultationStatus.COMPLETED,
    });
    await expect(
      calls.join(asClient(room), room.consultation.slug),
    ).rejects.toThrow(ConflictException);
  });

  it('hides the consultation from anyone who is not in it', async () => {
    const room = await openRoom();
    const stranger = await fixtures.createUser(Role.USER, BALANCE);
    await expect(
      calls.join(
        { userId: stranger.id, isLawyer: false },
        room.consultation.slug,
      ),
    ).rejects.toThrow(NotFoundException);
    // A lawyer cannot reach it as the client either.
    await expect(
      calls.join(
        { userId: room.lawyer.user.id, isLawyer: false },
        room.consultation.slug,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
