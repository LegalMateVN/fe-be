"use client";

import { FileCheck2 } from "lucide-react";

import { useTranslation } from "@/hooks/use-translation";
import { formatDateTime } from "@/lib/lawyer";
import type { ConsultationOutcome } from "@/types/consultation";

// The lawyer's written outcome, the client's record of the consultation.
export function ConsultationOutcomeView({ outcome }: { outcome: ConsultationOutcome }) {
  const { t, locale } = useTranslation();
  const parts = [
    { label: t("consultation.outcomeSummary"), text: outcome.summary },
    { label: t("consultation.outcomeLegalBasis"), text: outcome.legalBasis },
    { label: t("consultation.outcomeRecommendations"), text: outcome.recommendations },
  ];
  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" data-testid="consultation-outcome">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <FileCheck2 className="size-5 text-primary" />
        {t("consultation.outcomeTitle")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {formatDateTime(outcome.submittedAt, locale)}
      </p>
      <dl className="mt-4 space-y-4">
        {parts.map((part) => (
          <div key={part.label}>
            <dt className="text-sm font-semibold">{part.label}</dt>
            <dd className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{part.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
