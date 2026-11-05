import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import type { AvailabilityStatus } from "@/types/lawyer";

const DOT: Record<AvailabilityStatus, string> = {
  available_now: "bg-emerald-500",
  online: "bg-sky-500",
  busy: "bg-amber-500",
  offline: "bg-muted-foreground/50",
};

// The lawyer's live state (drives "Tư vấn ngay"): online while one of
// their tabs beats, available now by their own switch, busy while a
// consultation of theirs is in progress (worked out by the backend).
export function AvailabilityPill({
  status,
  className,
}: {
  status: AvailabilityStatus;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium",
        className,
      )}
    >
      <span className="relative flex size-2">
        {status === "available_now" && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span className={cn("relative inline-flex size-2 rounded-full", DOT[status])} />
      </span>
      {t(`lawyerPage.status.${status}`)}
    </span>
  );
}
