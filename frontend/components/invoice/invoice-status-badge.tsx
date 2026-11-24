"use client";

import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/invoice";

const STATUS: Record<InvoiceStatus, { label: TranslationKey; className: string }> = {
  issued: {
    label: "invoice.statusIssued",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900",
  },
  cancelled: {
    label: "invoice.statusCancelled",
    className: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-900",
  },
  replaced: {
    label: "invoice.statusReplaced",
    className: "bg-muted text-muted-foreground ring-border",
  },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { t } = useTranslation();
  const { label, className } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        className,
      )}
    >
      {t(label)}
    </span>
  );
}
