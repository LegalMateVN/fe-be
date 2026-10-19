"use client";

import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/use-translation";
import {
  VERIFICATION_STATUS_BADGE_CLASS,
  VERIFICATION_STATUS_LABEL,
} from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import type { VerificationStatus } from "@/types/lawyer";

export function VerificationStatusBadge({
  status,
  className,
}: {
  status: VerificationStatus;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <Badge
      variant="outline"
      className={cn(VERIFICATION_STATUS_BADGE_CLASS[status], className)}
    >
      {t(VERIFICATION_STATUS_LABEL[status])}
    </Badge>
  );
}
