"use client";

import { useTranslation } from "@/hooks/use-translation";
import { CONSULTATION_STATUS_CLASS, CONSULTATION_STATUS_LABEL } from "@/lib/consultation";
import { cn } from "@/lib/utils";
import type { ConsultationStatus } from "@/types/consultation";

export function ConsultationStatusBadge({ status }: { status: ConsultationStatus }) {
  const { t } = useTranslation();
  return (
    <span
      data-testid="consultation-status"
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        CONSULTATION_STATUS_CLASS[status],
      )}
    >
      {t(CONSULTATION_STATUS_LABEL[status])}
    </span>
  );
}
