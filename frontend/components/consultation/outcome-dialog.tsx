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
import type { TranslationKey } from "@/lib/i18n/translations";
import type { ConsultationOutcomePayload } from "@/types/consultation";

// Same limit as SubmitSummaryDto on the backend.
const MAX_FIELD_LENGTH = 5000;

const FIELDS: { key: keyof ConsultationOutcomePayload; label: TranslationKey; hint: TranslationKey }[] = [
  { key: "summary", label: "consultation.outcomeSummary", hint: "lawyerConsultations.summaryHint" },
  { key: "legalBasis", label: "consultation.outcomeLegalBasis", hint: "lawyerConsultations.legalBasisHint" },
  {
    key: "recommendations",
    label: "consultation.outcomeRecommendations",
    hint: "lawyerConsultations.recommendationsHint",
  },
];

// The lawyer's "Kết quả tư vấn": all three parts are required, and sending
// it completes the consultation. Mount it only while open.
export function OutcomeDialog({
  onSubmit,
  onClose,
}: {
  onSubmit: (payload: ConsultationOutcomePayload) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState<ConsultationOutcomePayload>({
    summary: "",
    legalBasis: "",
    recommendations: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (FIELDS.some(({ key }) => !values[key].trim())) {
      setError(t("lawyerConsultations.outcomeIncomplete"));
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSubmit({
        summary: values.summary.trim(),
        legalBasis: values.legalBasis.trim(),
        recommendations: values.recommendations.trim(),
      });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("lawyerConsultations.outcomeTitle")}</DialogTitle>
          <DialogDescription>{t("lawyerConsultations.outcomeDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {FIELDS.map(({ key, label, hint }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`outcome-${key}`}>{t(label)}</Label>
              <Textarea
                id={`outcome-${key}`}
                value={values[key]}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [key]: event.target.value }))
                }
                placeholder={t(hint)}
                maxLength={MAX_FIELD_LENGTH}
                className="min-h-24 text-sm"
              />
            </div>
          ))}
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
          <Button disabled={isSaving} onClick={handleSubmit}>
            {isSaving && <Loader2 className="animate-spin" />}
            {t("lawyerConsultations.outcomeSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
