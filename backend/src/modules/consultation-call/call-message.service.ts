import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MessageNotifyService } from '../consultation-messages/message-notify.service';
import {
  ConsultationMessage,
  MessageType,
} from '../consultation-messages/schemas/consultation-message.schema';
import { ConversationService } from '../conversation/conversation.service';
import { CallOutcome } from './enums/call.enums';

// Duplicate key on (senderId, clientMessageId): this call is already in
// the thread.
const MONGO_DUPLICATE_KEY = 11000;

// A closed call, as the thread needs it.
export interface ClosedCall {
  callId: number;
  conversationId: number;
  consultationId: number;
  callerId: number;
  calleeId: number;
  outcome: CallOutcome;
  durationSeconds: number;
  endedAt: Date;
}

// Writes a closed call into the chat thread, the way a messaging app lists
// calls between the messages (phase2-data-model.md §4, "Cuộc gọi trong
// luồng tin"). The message is the caller's, sent to the one called, so it
// sits on the caller's side and reaches the other through the same hint,
// unread count and inbox line as any message.
//
// Only a missed call is left unread, for the one who missed it; anything
// else both of them already saw happen.
//
// Mongo is not in the call's Postgres transaction, so this runs after the
// call is closed. The call's id is the message's clientMessageId: writing
// it twice (a retry) keeps one. A failure is logged and never undoes the
// hang-up: the call itself is what counts, the line in the thread follows
// it.
@Injectable()
export class CallMessageService {
  private readonly logger = new Logger(CallMessageService.name);

  constructor(
    @InjectModel(ConsultationMessage.name)
    private readonly messages: Model<ConsultationMessage>,
    private readonly conversations: ConversationService,
  ) {}

  static clientMessageId(callId: number): string {
    return `call-${callId}`;
  }

  async record(call: ClosedCall): Promise<void> {
    try {
      await this.messages.create({
        conversationId: call.conversationId,
        consultationId: call.consultationId,
        senderId: call.callerId,
        recipientId: call.calleeId,
        type: MessageType.CALL,
        content: '',
        attachments: null,
        clientMessageId: CallMessageService.clientMessageId(call.callId),
        readAt: call.outcome === CallOutcome.MISSED ? null : call.endedAt,
        notify: MessageNotifyService.freshNotify(),
        replyTo: null,
        reactions: [],
        recalledAt: null,
        changedAt: call.endedAt,
        call: {
          callId: call.callId,
          outcome: call.outcome,
          durationSeconds: call.durationSeconds,
        },
      });
      await this.conversations.touch(call.conversationId, call.endedAt);
    } catch (error) {
      if ((error as { code?: number }).code === MONGO_DUPLICATE_KEY) return;
      this.logger.warn(
        `Could not write call id=${call.callId} into its thread: ${String(error)}`,
      );
    }
  }
}
