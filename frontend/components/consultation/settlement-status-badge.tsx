"use client";

import { useTranslation } from "@/hooks/use-translation";
import { SETTLEMENT_STATUS_CLASS, SETTLEMENT_STATUS_LABEL } from "@/lib/consultation";
import { cn } from "@/lib/utils";
import type { SettlementStatus } from "@/types/consultation";

// Where a consultation's money is, next to its status on the admin pages.
export function SettlementStatusBadge({ status }: { status: SettlementStatus }) {
  const { t } = useTranslation();
  return (
    <span
      data-testid="settlement-status"
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        SETTLEMENT_STATUS_CLASS[status],
      )}
    >
      {t(SETTLEMENT_STATUS_LABEL[status])}
    </span>
  );
}
