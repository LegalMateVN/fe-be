"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

// "Xuất Excel" beside an admin list's filters: gathers every page under
// the current filters and downloads the report (hooks/use-excel-export.ts).
// A failure is said right under the button; the page itself is untouched.
export function ExportExcelButton({
  onExport,
  className,
}: {
  onExport: () => Promise<void>;
  className?: string;
}) {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async () => {
    setExporting(true);
    setFailed(false);
    try {
      await onExport();
    } catch {
      setFailed(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={cn("flex flex-col items-end gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        onClick={run}
        disabled={exporting}
        data-testid="export-excel"
      >
        {exporting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="size-4 text-emerald-600" />
        )}
        {exporting ? t("excelExport.exporting") : t("excelExport.button")}
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          {t("excelExport.failed")}
        </p>
      )}
    </div>
  );
}
