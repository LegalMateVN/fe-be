"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import {
  MAX_REPORT_DESCRIPTION_LENGTH,
  MIN_REPORT_DESCRIPTION_LENGTH,
  REPORT_CATEGORY_LABEL,
} from "@/lib/report";
import { cn } from "@/lib/utils";
import type { CreateReportPayload, ReportCategory } from "@/types/report";

const REPORT_CATEGORIES: ReportCategory[] = ["misconduct", "quality", "other"];

// Reporting the lawyer (pick what it's about) or disputing the
// consultation, which freezes the lawyer's earning until an admin decides.
// Mount it only while open.
export function ReportDialog({
  kind,
  description,
  onSubmit,
  onClose,
}: {
  kind: "report" | "dispute";
  // What happens next, shown under the title.
  description: string;
  onSubmit: (payload: CreateReportPayload) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<ReportCategory | null>(
    kind === "dispute" ? "dispute_refund" : null,
  );
  const [text, setText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const length = text.trim().length;

  const handleSubmit = async () => {
    if (!category) {
      setError(t("report.categoryRequired"));
      return;
    }
    if (length < MIN_REPORT_DESCRIPTION_LENGTH) {
      setError(interpolate(t("report.tooShort"), { min: MIN_REPORT_DESCRIPTION_LENGTH }));
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSubmit({ category, description: text.trim() });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(kind === "dispute" ? "report.disputeTitle" : "report.reportTitle")}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {kind === "report" && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">{t("report.categoryLabel")}</p>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
              {REPORT_CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={category === item}
                  onClick={() => setCategory(item)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm transition-colors",
                    category === item
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {t(REPORT_CATEGORY_LABEL[item])}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="report-description">
            {t(kind === "dispute" ? "report.disputeLabel" : "report.descriptionLabel")}
          </Label>
          <Textarea
            id="report-description"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={MAX_REPORT_DESCRIPTION_LENGTH}
            className="min-h-28 text-sm"
          />
          <p className="text-right text-xs text-muted-foreground tabular-nums">
            {length}/{MAX_REPORT_DESCRIPTION_LENGTH}
          </p>
        </div>
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose}>
            {t("consultation.back")}
          </Button>
          <Button variant={kind === "dispute" ? "destructive" : "default"} disabled={isSaving} onClick={handleSubmit}>
            {isSaving && <Loader2 className="animate-spin" />}
            {t(kind === "dispute" ? "report.disputeSubmit" : "report.reportSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
