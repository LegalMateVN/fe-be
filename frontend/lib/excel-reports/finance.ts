import { CONSULTATION_STATUS_LABEL } from "@/lib/consultation";
import { excelSheet, fetchAllRows } from "@/lib/excel-export";
import { WALLET_TRANSACTION_LABEL } from "@/lib/wallet";
import * as financeService from "@/services/finance.service";
import type { WalletTransactionType } from "@/types/wallet";

import type { ReportDraft, Translate } from "./types";

// /admin/finance as a finance report: the overview figures, the money held
// for consultations, and the ledger under the page's type filter.
export async function financeReport(
  t: Translate,
  type: WalletTransactionType | "all",
): Promise<ReportDraft> {
  const typeParam = type === "all" ? {} : { type };
  const [summary, held, ledger] = await Promise.all([
    financeService.getFinanceSummary(),
    fetchAllRows(financeService.getHeldConsultations),
    fetchAllRows((params) =>
      financeService.getFinanceTransactions({ ...params, ...typeParam }),
    ),
  ]);

  const figures: [string, number][] = [
    [t("adminFinance.ownerBalance"), summary.ownerBalance],
    [t("adminFinance.escrow"), summary.escrowBalance],
    [t("adminFinance.revenue"), summary.platformRevenue],
    [t("adminFinance.pendingWithdrawals"), summary.pendingWithdrawalAmount],
    [t("adminFinance.totalTopup"), summary.totalTopup],
    [t("adminFinance.totalPayout"), summary.totalWithdrawalPayout],
    [t("adminFinance.totalFee"), summary.totalPlatformFee],
    [t("adminFinance.netAdjustment"), summary.netAdjustment],
    [t("adminFinance.deletionRefund"), summary.totalAccountDeletionRefund],
    [t("adminFinance.ownerPending"), summary.ownerPendingBalance],
  ];

  return {
    title: t("adminFinance.title"),
    fileName: "tai-chinh",
    filters:
      type === "all"
        ? []
        : [
            {
              label: t("adminFinance.typeFilter"),
              value: t(WALLET_TRANSACTION_LABEL[type]),
            },
          ],
    sheets: [
      excelSheet({
        name: t("excelExport.sheet.overview"),
        rows: figures,
        columns: [
          { header: t("excelExport.col.metric"), value: ([label]) => label },
          {
            header: t("adminFinance.amount"),
            value: ([, amount]) => amount,
            kind: "money",
          },
        ],
      }),
      excelSheet({
        name: t("adminFinance.heldTitle"),
        rows: held.rows,
        total: held.total,
        columns: [
          {
            header: t("adminFinance.heldConsultation"),
            value: (r) => r.serviceName,
          },
          {
            header: t("excelExport.col.status"),
            value: (r) => t(CONSULTATION_STATUS_LABEL[r.status]),
          },
          { header: t("excelExport.col.client"), value: (r) => r.clientName },
          { header: t("excelExport.col.lawyer"), value: (r) => r.lawyerName },
          {
            header: t("excelExport.col.start"),
            value: (r) => r.startAt,
            kind: "datetime",
          },
          {
            header: t("adminFinance.heldEnded"),
            value: (r) => r.endAt,
            kind: "datetime",
          },
          {
            header: t("adminFinance.heldOverdueRow"),
            value: (r) => (r.overdueSince ? t("excelExport.yes") : ""),
          },
          {
            header: t("adminFinance.amount"),
            value: (r) => r.price,
            kind: "money",
            sum: true,
          },
        ],
      }),
      excelSheet({
        name: t("adminFinance.ledgerTitle"),
        rows: ledger.rows,
        total: ledger.total,
        columns: [
          {
            header: t("excelExport.col.time"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("adminFinance.wallet"),
            value: (r) =>
              r.walletCode ?? r.ownerName ?? t("adminFinance.unknownOwner"),
          },
          {
            header: t("excelExport.col.email"),
            value: (r) => r.ownerEmail ?? t("adminFinance.systemWallet"),
          },
          {
            header: t("adminFinance.type"),
            value: (r) => t(WALLET_TRANSACTION_LABEL[r.type]),
          },
          {
            header: t("excelExport.col.direction"),
            value: (r) =>
              t(
                r.direction === "credit"
                  ? "excelExport.credit"
                  : "excelExport.debit",
              ),
          },
          // Signed, so a column sum is the net change.
          {
            header: t("adminFinance.amount"),
            value: (r) => (r.direction === "credit" ? r.amount : -r.amount),
            kind: "money",
            sum: true,
          },
          {
            header: t("adminFinance.balanceAfter"),
            value: (r) => r.balanceAfter,
            kind: "money",
          },
          {
            header: t("excelExport.col.note"),
            value: (r) =>
              [r.bucket === "pending" ? t("wallet.pending") : null, r.note]
                .filter(Boolean)
                .join(" · "),
          },
        ],
      }),
    ],
  };
}
