// Pure rules for reports and disputes (phase2-data-model.md §4, §6), free of
// DB/Nest dependencies so they're unit-tested directly
// (report.rules.spec.ts). The service repeats the dispute condition in its
// UPDATE … WHERE, so a dispute racing the settle cron can't both happen.

import {
  ConsultationStatus,
  SettlementStatus,
} from '../consultation/enums/consultation.enums';

export const MIN_REPORT_DESCRIPTION_LENGTH = 20;
export const MAX_REPORT_DESCRIPTION_LENGTH = 2000;

// Once the lawyer has had anything to do with the request — answered it,
// held it, took part — the client can report how they behaved. Not while
// it's only waiting, or when nobody ever answered.
const NOT_REPORTABLE = [
  ConsultationStatus.REQUESTED,
  ConsultationStatus.EXPIRED,
];

export function canReport(status: ConsultationStatus): boolean {
  return !NOT_REPORTABLE.includes(status);
}

export interface DisputeCheckInput {
  status: ConsultationStatus;
  settlementStatus: SettlementStatus;
  settleAt: Date | null;
}

// A completed consultation can be disputed while its earning is still
// waiting out the hold (earningHoldHours): after that the lawyer may have
// withdrawn it, and there's nothing left to take back.
export function canDispute(
  consultation: DisputeCheckInput,
  now: Date,
): boolean {
  return (
    consultation.status === ConsultationStatus.COMPLETED &&
    consultation.settlementStatus === SettlementStatus.RELEASED &&
    consultation.settleAt !== null &&
    now < consultation.settleAt
  );
}
