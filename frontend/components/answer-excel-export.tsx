"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as chatService from "@/services/chat.service";

// A markdown table's delimiter row: "|---|:---:|" (the leading and
// trailing pipes are optional, three dashes at least).
const TABLE_DELIMITER_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/m;

export function hasMarkdownTable(content: string): boolean {
  return TABLE_DELIMITER_RE.test(content);
}

// "Xuất Excel" under an AI answer with a table (any role's assistant): the
// backend turns each of its tables into a sheet
// (GET …/messages/:id/export/xlsx). Always shown, not only on hover: the
// assistant tells people to press it when they ask for a spreadsheet.
export function AnswerExcelExport({
  sessionId,
  messageId,
}: {
  sessionId: number;
  messageId: string;
}) {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setExporting(true);
    setError(null);
    try {
      const { blob, fileName } = await chatService.downloadMessageExcel(
        sessionId,
        messageId,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(getApiErrorMessage(err) || t("excelExport.failed"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={download}
        disabled={exporting}
        data-testid="answer-excel-export"
        className="h-8 rounded-full"
      >
        {exporting ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <FileSpreadsheet className="size-3.5 text-emerald-600" />
        )}
        {t("excelExport.button")}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
