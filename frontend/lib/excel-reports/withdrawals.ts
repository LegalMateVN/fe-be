import { excelSheet, fetchAllRows } from "@/lib/excel-export";
import { bankLabel, WITHDRAWAL_STATUS_LABEL } from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type { WithdrawalStatus } from "@/types/withdrawal";

import type { ReportDraft, Translate } from "./types";

// /admin/withdrawals: the payout queue under its status filter, with what
// a bank reconciliation needs (account, holder, transfer reference).
export async function withdrawalsReport(
  t: Translate,
  status: WithdrawalStatus | "all",
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows((params) =>
    withdrawalService.getAdminWithdrawals({
      ...params,
      ...(status === "all" ? {} : { status }),
    }),
  );
  return {
    title: t("adminWithdrawals.title"),
    fileName: "rut-tien",
    filters:
      status === "all"
        ? []
        : [
            {
              label: t("common.statusLabel"),
              value: t(WITHDRAWAL_STATUS_LABEL[status]),
            },
          ],
    sheets: [
      excelSheet({
        name: t("adminWithdrawals.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.code"),
            value: (r) => r.code,
            kind: "number",
          },
          {
            header: t("excelExport.col.time"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("adminWithdrawals.requestedBy"),
            value: (r) => r.userName,
          },
          { header: t("excelExport.col.email"), value: (r) => r.userEmail },
          {
            header: t("adminWithdrawals.amount"),
            value: (r) => r.amount,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.fee"),
            value: (r) => r.feeAmount,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.bank"),
            value: (r) =>
              bankLabel(r.bankSnapshot.bankCode, r.bankSnapshot.bankName),
          },
          {
            header: t("excelExport.col.accountNumber"),
            value: (r) => r.bankSnapshot.accountNumber,
          },
          {
            header: t("excelExport.col.accountHolder"),
            value: (r) => r.bankSnapshot.accountHolderName,
          },
          {
            header: t("common.statusLabel"),
            value: (r) => t(WITHDRAWAL_STATUS_LABEL[r.status]),
          },
          {
            header: t("excelExport.col.processedAt"),
            value: (r) => r.processedAt,
            kind: "datetime",
          },
          {
            header: t("adminWithdrawals.referenceLabel"),
            value: (r) => r.payoutReference,
          },
          {
            header: t("excelExport.col.note"),
            value: (r) => r.adminNote ?? r.payoutError,
          },
        ],
      }),
    ],
  };
}
