import {
  auditActionText,
  auditActorText,
  auditDetailLines,
  auditTargetText,
} from "@/lib/audit-log";
import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import type { Locale } from "@/lib/i18n/translations";
import * as auditLogService from "@/services/audit-log.service";
import type { AuditLogQuery } from "@/types/audit-log";

import type { ReportDraft, Translate } from "./types";

// /admin/audit-logs: the log under the page's filters, one row per action,
// with what an inspection asks for (who, when, from where, what changed).
export async function auditLogsReport(
  t: Translate,
  locale: Locale,
  query: AuditLogQuery,
  // The filters as the page shows them, already in words.
  shown: ExcelFilter[],
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows((params) =>
    auditLogService.getAuditLogs({ ...params, ...query }),
  );
  return {
    title: t("auditLog.title"),
    fileName: "nhat-ky-thao-tac",
    filters: shown,
    sheets: [
      excelSheet({
        name: t("auditLog.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.time"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("auditLog.colActor"),
            value: (r) => auditActorText(t, r),
          },
          {
            header: t("excelExport.col.email"),
            value: (r) => r.actor.email ?? "",
          },
          {
            header: t("auditLog.colAction"),
            value: (r) => auditActionText(t, r.action),
          },
          {
            header: t("auditLog.colTarget"),
            value: (r) => auditTargetText(t, r),
          },
          {
            header: t("auditLog.colDetails"),
            value: (r) => auditDetailLines(t, r, locale).join("; "),
            width: 60,
          },
          { header: t("auditLog.colIp"), value: (r) => r.ip ?? "" },
          {
            header: t("auditLog.colActionCode"),
            value: (r) => r.action,
          },
        ],
      }),
    ],
  };
}
