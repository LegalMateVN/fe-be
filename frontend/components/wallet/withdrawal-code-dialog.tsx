"use client";

import { AlertCircle, Loader2, MailCheck, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatTime } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import * as withdrawalService from "@/services/withdrawal.service";
import type { Withdrawal, WithdrawalCodeSent } from "@/types/withdrawal";

// The backend's one-code-a-minute limit (WithdrawalCodeService).
const RESEND_COOLDOWN_SECONDS = 60;

export interface PendingWithdrawal {
  bankAccountId: number;
  amount: number;
  // Already formatted, e.g. "500.000 ₫".
  amountLabel: string;
  // Bank and masked number, e.g. "Vietcombank ••••5678".
  accountLabel: string;
  sent: WithdrawalCodeSent;
}

// The second step of a withdrawal (phase2-data-model.md §3.3): the code
// mailed for this account and amount. Nothing has moved until it is
// confirmed; closing the dialog just drops the request. Mounted per request
// (keyed by the caller), so its state starts fresh each time.
export function WithdrawalCodeDialog({
  pending,
  onClose,
  onConfirmed,
}: {
  pending: PendingWithdrawal;
  onClose: () => void;
  onConfirmed: (request: Withdrawal) => void;
}) {
  const { t, locale } = useTranslation();
  const [sent, setSent] = useState(pending.sent);
  const [code, setCode] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsConfirming(true);
    try {
      onConfirmed(
        await withdrawalService.createWithdrawal(
          pending.bankAccountId,
          pending.amount,
          code,
        ),
      );
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("withdrawal.createError"));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setIsResending(true);
    try {
      setSent(
        await withdrawalService.sendWithdrawalCode(
          pending.bankAccountId,
          pending.amount,
        ),
      );
      setCode("");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("withdrawal.codeSendError"));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleConfirm} noValidate>
          <DialogHeader>
            <DialogTitle>{t("withdrawal.codeTitle")}</DialogTitle>
            <DialogDescription>
              {interpolate(t("withdrawal.codeSummary"), {
                amount: pending.amountLabel,
                account: pending.accountLabel,
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <p className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              {interpolate(t("withdrawal.codeSentTo"), {
                email: sent.sentTo,
                time: formatTime(new Date(sent.expiresAt), locale),
              })}
            </p>

            <div className="space-y-2">
              <Label htmlFor="withdrawal-code">
                {t("withdrawal.codeLabel")}
              </Label>
              <Input
                id="withdrawal-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="h-12 text-center text-xl tracking-[0.5em]"
              />
            </div>

            <Button
              type="button"
              variant="link"
              className="h-auto p-0 text-xs"
              onClick={() => void handleResend()}
              disabled={isResending || secondsLeft > 0}
            >
              {isResending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RotateCw className="size-3.5" />
              )}
              {secondsLeft > 0
                ? interpolate(t("withdrawal.codeResendIn"), {
                    seconds: secondsLeft,
                  })
                : t("withdrawal.codeResend")}
            </Button>

            {error && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={code.length !== 6 || isConfirming}
            >
              {isConfirming && <Loader2 className="size-4 animate-spin" />}
              {t("withdrawal.codeConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
