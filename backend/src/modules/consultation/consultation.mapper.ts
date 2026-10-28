import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { User } from '../user/entities/user.entity';
import {
  canRespond,
  canSubmitSummary,
  cancelDeadline,
  findCancelViolation,
} from './consultation-lifecycle.rules';
import { Consultation } from './entities/consultation.entity';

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

// What both sides see; ids stay internal (the slug is the public handle).
function toConsultationBase(consultation: Consultation) {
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
        : consultation.cancelledById === consultation.userId
          ? ('client' as const)
          : ('lawyer' as const),
    cancelReason: consultation.cancelReason,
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

// The client's view: who the lawyer is, and whether they can still cancel.
export function toClientConsultation(
  consultation: Consultation,
  lawyer: LawyerProfile & { user: User },
  rules: MappingRules,
) {
  return {
    ...toConsultationBase(consultation),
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
  rules: MappingRules,
) {
  return {
    ...toConsultationBase(consultation),
    client: person(client),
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

export type ClientConsultation = ReturnType<typeof toClientConsultation>;
export type LawyerConsultation = ReturnType<typeof toLawyerConsultation>;
