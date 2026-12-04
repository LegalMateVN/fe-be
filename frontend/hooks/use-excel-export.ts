"use client";

import { useCallback } from "react";

import { useTranslation } from "@/hooks/use-translation";
import {
  downloadExcelReport,
  type ExcelReport,
  MAX_EXPORT_ROWS,
} from "@/lib/excel-export";
import { interpolate } from "@/lib/i18n/translations";
import { useAuthStore } from "@/store/auth-store";

// Downloads a report (lib/excel-export.ts) with the words of the page's
// language and the signed-in admin as who exported it.
export function useExcelExport() {
  const { t } = useTranslation();
  const exportedBy = useAuthStore((state) => state.user?.name);

  return useCallback(
    (report: Omit<ExcelReport, "labels" | "exportedBy">) =>
      downloadExcelReport({
        ...report,
        exportedBy,
        labels: {
          exportedAt: t("excelExport.exportedAt"),
          exportedBy: t("excelExport.exportedBy"),
          filters: t("excelExport.filters"),
          noFilter: t("excelExport.noFilter"),
          rows: t("excelExport.rows"),
          total: t("excelExport.total"),
          truncated: (shown, total) =>
            interpolate(t("excelExport.truncated"), {
              shown,
              total,
              max: MAX_EXPORT_ROWS,
            }),
        },
      }),
    [t, exportedBy],
  );
}
