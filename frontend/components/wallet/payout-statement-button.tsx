"use client";

import { Loader2, Printer } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as withdrawalService from "@/services/withdrawal.service";

// Saves the payout statement (bảng kê chi) the admin signs by hand
// (accountant-voucher.md § A4.4), for a whole batch or one request. Both
// the admin and the accountant may print it: printing moves no money.
export function PayoutStatementButton({
  target,
  code,
  label,
  compact = false,
}: {
  target: { batchId: number } | { withdrawalId: number };
  // LMB… or LMW…, for the file name.
  code: string;
  label: string;
  // An icon button for a table row; otherwise a labelled button.
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await withdrawalService.downloadPayoutStatement(
        target,
        `bang-ke-chi-${code}.pdf`,
      );
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminWithdrawals.statementError"));
    } finally {
      setIsLoading(false);
    }
  };

  const icon = isLoading ? (
    <Loader2 className="size-3.5 animate-spin" />
  ) : (
    <Printer className="size-3.5" />
  );

  return (
    <span className="inline-flex flex-col items-end gap-1">
      {compact ? (
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClick}
          disabled={isLoading}
          title={label}
          aria-label={label}
          data-testid="statement-button"
        >
          {icon}
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={handleClick}
          disabled={isLoading}
          data-testid="statement-button"
        >
          {icon}
          {label}
        </Button>
      )}
      {error && (
        <span className="max-w-56 text-xs text-destructive" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
