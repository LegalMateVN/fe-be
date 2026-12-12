import { paidAmountOf } from '../consultation/entities/consultation.entity';
import { Report } from './entities/report.entity';

// A report as its reporter sees it on the consultation, and a dispute as
// the lawyer sees it there.
export function toConsultationReport(report: Report) {
  return {
    id: report.id,
    category: report.category,
    status: report.status,
    description: report.description,
    adminNote: report.adminNote,
    refundAmount: report.refundAmount,
    createdAt: report.createdAt,
    resolvedAt: report.resolvedAt,
  };
}

export type ConsultationReport = ReturnType<typeof toConsultationReport>;

// Everything an admin needs to decide: both people and the consultation
// with its money and outcome. Expects reporter, lawyerProfile.user (both
// withDeleted) and consultation loaded.
export function toAdminReport(report: Report) {
  const { consultation, reporter } = report;
  const lawyer = report.lawyerProfile.user;
  return {
    ...toConsultationReport(report),
    reporter: {
      id: reporter.id,
      name: reporter.name,
      email: reporter.email,
      isDeleted: reporter.deletedAt !== null,
    },
    lawyer: {
      slug: report.lawyerProfile.slug,
      name: lawyer.name,
      email: lawyer.email,
      isDeleted: lawyer.deletedAt !== null,
    },
    consultation: {
      slug: consultation.slug,
      mode: consultation.mode,
      channel: consultation.channel,
      status: consultation.status,
      settlementStatus: consultation.settlementStatus,
      serviceName: consultation.serviceName,
      startAt: consultation.startAt,
      endAt: consultation.endAt,
      price: consultation.price,
      // A voucher's discount, and what the client paid: the most a
      // dispute can give back (accountant-voucher.md § B5).
      discountAmount: consultation.discountAmount,
      paidAmount: paidAmountOf(consultation),
      platformFee: consultation.platformFee,
      lawyerEarning: consultation.lawyerEarning,
      settleAt: consultation.settleAt,
      completedAt: consultation.completedAt,
      problemDescription: consultation.problemDescription,
      outcome: consultation.summarySubmittedAt
        ? {
            summary: consultation.summary,
            legalBasis: consultation.legalBasis,
            recommendations: consultation.recommendations,
            submittedAt: consultation.summarySubmittedAt,
          }
        : null,
    },
  };
}

export type AdminReport = ReturnType<typeof toAdminReport>;
