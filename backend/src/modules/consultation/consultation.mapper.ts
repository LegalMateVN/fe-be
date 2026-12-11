import { ConsultationMessage } from '../consultation-messages/schemas/consultation-message.schema';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { User } from '../user/entities/user.entity';
import {
  canRespond,
  canSubmitSummary,
  cancelDeadline,
  findCancelViolation,
  isAwaitingOutcome,
} from './consultation-lifecycle.rules';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation, paidAmountOf } from './entities/consultation.entity';
import { ConsultationStatus } from './enums/consultation.enums';

export interface MappingRules {
  now: Date;
  cancelCutoffMinutes: number;
}

// The other side as shown to each party. A deleted account keeps its
// consultations but not its name (the FE shows "Tài khoản đã xoá").
function person(user: User) {
  return user.deletedAt
    ? { name: null, avatarUrl: null }
    : { name: user.name, avatarUrl: user.avatarUrl ?? null };
}

export type ConsultationActor = 'client' | 'lawyer' | 'admin' | 'system';

// Who someone is to the consultation: one of its two sides, or else an
// admin (a forced deletion cancels under the admin's id).
function partyOf(
  consultation: Pick<Consultation, 'userId'>,
  lawyerUserId: number,
  userId: number,
): Exclude<ConsultationActor, 'system'> {
  if (userId === consultation.userId) return 'client';
  if (userId === lawyerUserId) return 'lawyer';
  return 'admin';
}

// Who acted on it; nobody is the cron.
export function actorOf(
  consultation: Pick<Consultation, 'userId'>,
  lawyerUserId: number,
  actorId: number | null,
): ConsultationActor {
  return actorId === null
    ? 'system'
    : partyOf(consultation, lawyerUserId, actorId);
}

// What both sides see; ids stay internal (the slug is the public handle).
function toConsultationBase(consultation: Consultation, lawyerUserId: number) {
  return {
    slug: consultation.slug,
    // Where the chat room lives; null for a booking from before step 6.
    conversationSlug: consultation.conversation?.slug ?? null,
    mode: consultation.mode,
    channel: consultation.channel,
    status: consultation.status,
    settlementStatus: consultation.settlementStatus,
    startAt: consultation.startAt,
    endAt: consultation.endAt,
    respondBy: consultation.respondBy,
    serviceName: consultation.serviceName,
    price: consultation.price,
    problemDescription: consultation.problemDescription,
    // Who cancelled; a rejection's reason is in cancelReason too.
    cancelledBy:
      consultation.cancelledById === null
        ? null
        : partyOf(consultation, lawyerUserId, consultation.cancelledById),
    cancelReason: consultation.cancelReason,
    // Cancelled because the lawyer never turned up (§4, "Vắng mặt"): the
    // only cancellation with nobody as the canceller — the no-show run,
    // or the client giving up on an absent lawyer.
    lawyerNoShow:
      consultation.status === ConsultationStatus.CANCELLED &&
      consultation.cancelledById === null,
    outcome: consultation.summarySubmittedAt
      ? {
          summary: consultation.summary,
          legalBasis: consultation.legalBasis,
          recommendations: consultation.recommendations,
          submittedAt: consultation.summarySubmittedAt,
        }
      : null,
    completedAt: consultation.completedAt,
    createdAt: consultation.createdAt,
  };
}

// A voucher spent on it (accountant-voucher.md § B4, B7): what it took off,
// what the client paid and which voucher, as the client's detail page and
// the admin's show it. The voucher's name needs userVoucher.campaign
// loaded; without it (just booked, or the voucher gone) it is null.
function voucherPart(consultation: Consultation) {
  const campaign = consultation.userVoucher?.campaign;
  return {
    discountAmount: consultation.discountAmount,
    paidAmount: paidAmountOf(consultation),
    voucher:
      consultation.discountAmount > 0 && campaign
        ? { name: campaign.name, code: campaign.code }
        : null,
  };
}

// The client's view: who the lawyer is, and whether they can still cancel.
export function toClientConsultation(
  consultation: Consultation,
  lawyer: LawyerProfile & { user: User },
  rules: MappingRules,
) {
  return {
    ...toConsultationBase(consultation, lawyer.userId),
    ...voucherPart(consultation),
    lawyer: { slug: lawyer.slug, ...person(lawyer.user) },
    actions: {
      canCancel:
        findCancelViolation(
          consultation,
          'client',
          rules.now,
          rules.cancelCutoffMinutes,
        ) === null,
      cancelDeadline: cancelDeadline(consultation, rules.cancelCutoffMinutes),
    },
  };
}

// The lawyer's view: the client, the split of the price, and what they can
// do next.
export function toLawyerConsultation(
  consultation: Consultation,
  client: User,
  lawyerUserId: number,
  rules: MappingRules,
) {
  return {
    ...toConsultationBase(consultation, lawyerUserId),
    client: person(client),
    // Both percents, so a new lawyer sees "7% · ưu đãi thành viên mới"
    // (accountant-voucher.md § B8 L1), and the fee programme's name for
    // "5% · Tháng đất đai" (L2).
    platformFeePercent: consultation.platformFeePercent,
    standardFeePercent: consultation.standardFeePercent,
    feePromotionName: consultation.feePromotion?.name ?? null,
    platformFee: consultation.platformFee,
    lawyerEarning: consultation.lawyerEarning,
    settleAt: consultation.settleAt,
    actions: {
      canRespond: canRespond(consultation, rules.now),
      canCancel:
        findCancelViolation(
          consultation,
          'lawyer',
          rules.now,
          rules.cancelCutoffMinutes,
        ) === null,
      cancelDeadline: cancelDeadline(consultation, rules.cancelCutoffMinutes),
      canSubmitSummary: canSubmitSummary(consultation),
    },
  };
}

// An account as an admin sees it: the real name and email, a deleted one's
// too (until it's anonymized), and whether it's gone.
function adminPerson(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isDeleted: user.deletedAt !== null,
  };
}

// The admin's view: both sides named, the whole split of the price, and
// whether the time is up with no outcome. Read-only — an admin doesn't act
// on a consultation here (disputes are decided on the report). Expects
// user and lawyerProfile.user loaded, withDeleted.
export function toAdminConsultation(consultation: Consultation, now: Date) {
  const lawyer = consultation.lawyerProfile;
  return {
    ...toConsultationBase(consultation, lawyer.userId),
    ...voucherPart(consultation),
    client: adminPerson(consultation.user),
    lawyer: { slug: lawyer.slug, ...adminPerson(lawyer.user) },
    platformFeePercent: consultation.platformFeePercent,
    standardFeePercent: consultation.standardFeePercent,
    feePromotionName: consultation.feePromotion?.name ?? null,
    platformFee: consultation.platformFee,
    lawyerEarning: consultation.lawyerEarning,
    settleAt: consultation.settleAt,
    overdueSince: isAwaitingOutcome(consultation, now)
      ? consultation.endAt
      : null,
  };
}

// One line of the consultation's log, with who did it instead of an id.
export function toAdminConsultationEvent(
  event: ConsultationEvent,
  consultation: Consultation,
) {
  return {
    type: event.type,
    actor: actorOf(
      consultation,
      consultation.lawyerProfile.userId,
      event.actorId,
    ),
    metadata: event.metadata,
    createdAt: event.createdAt,
  };
}

export type ClientConsultation = ReturnType<typeof toClientConsultation>;
export type LawyerConsultation = ReturnType<typeof toLawyerConsultation>;
export type AdminConsultation = ReturnType<typeof toAdminConsultation>;
export type AdminConsultationEvent = ReturnType<
  typeof toAdminConsultationEvent
>;

// One message of the consultation as an admin reads it: who wrote it as
// one of the two sides (system messages have no sender).
export function toAdminConsultationMessage(
  message: ConsultationMessage,
  consultation: Consultation & { lawyerProfile: LawyerProfile },
) {
  return {
    id: String(message._id),
    type: message.type,
    sender: actorOf(
      consultation,
      consultation.lawyerProfile.userId,
      message.senderId,
    ),
    // The original, even when recalled: the transcript is the evidence
    // in a dispute (§7), and a recall only hides it from the two parties.
    content: message.content,
    readAt: message.readAt,
    createdAt: message.createdAt,
    recalledAt: message.recalledAt ?? null,
    // A call in the thread: the sender is the one who called.
    call: message.call
      ? {
          outcome: message.call.outcome,
          durationSeconds: message.call.durationSeconds,
        }
      : null,
    attachments: (message.attachments ?? []).map((attachment) => ({
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      size: attachment.size,
      durationMs: attachment.durationMs ?? null,
      waveform: attachment.waveform ?? null,
    })),
    replyTo: message.replyTo
      ? {
          messageId: message.replyTo.messageId,
          sender: actorOf(
            consultation,
            consultation.lawyerProfile.userId,
            message.replyTo.senderId,
          ),
          excerpt: message.replyTo.excerpt,
          hasAttachments: message.replyTo.hasAttachments,
        }
      : null,
    reactions: (message.reactions ?? []).map((reaction) => ({
      emoji: reaction.emoji,
      by: actorOf(
        consultation,
        consultation.lawyerProfile.userId,
        reaction.userId,
      ),
    })),
  };
}

export type AdminConsultationMessage = ReturnType<
  typeof toAdminConsultationMessage
>;
