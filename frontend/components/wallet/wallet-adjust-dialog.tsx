"use client";

import { AlertCircle, Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { cn } from "@/lib/utils";
import * as walletService from "@/services/wallet.service";
import type { User } from "@/types/user";
import type { WalletSummary } from "@/types/wallet";

// Same caps as CreateWalletAdjustmentDto on the backend.
const MAX_ADJUSTMENT_AMOUNT = 100_000_000;
const NOTE_MAX_LENGTH = 500;

type Direction = "credit" | "debit";

interface WalletAdjustDialogProps {
  // null = closed. Mount with key={user.id} so each user starts fresh.
  user: User | null;
  onClose: () => void;
  // Called after a successful adjustment, just before the dialog closes, so
  // the page can confirm it (a second click can't repeat it by mistake).
  onAdjusted?: (user: User, summary: WalletSummary) => void;
  // The admin only looks: moving money by hand is the accountant's job.
  readOnly?: boolean;
}

// Accountant: credit or debit a user's available balance by hand (demos
// before top-ups exist, corrections). The note is shown in the user's
// history. The admin sees the same balances, read-only.
export function WalletAdjustDialog({
  user,
  onClose,
  onAdjusted,
  readOnly = false,
}: WalletAdjustDialogProps) {
  const { t, locale } = useTranslation();
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [direction, setDirection] = useState<Direction>("credit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let ignore = false;
    walletService
      .getUserWallet(user.id)
      .then((wallet) => !ignore && setSummary(wallet))
      .catch(
        (err: unknown) =>
          !ignore &&
          setError(getApiErrorMessage(err) || t("adminWallet.loadError")),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const parsedAmount = Number(amount);
  const isAmountValid =
    Number.isInteger(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= MAX_ADJUSTMENT_AMOUNT;
  const signedAmount = direction === "credit" ? parsedAmount : -parsedAmount;
  const balanceAfter =
    summary && isAmountValid ? summary.balance + signedAmount : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    if (!isAmountValid) {
      setError(t("adminWallet.amountInvalid"));
      return;
    }
    if (!note.trim()) {
      setError(t("adminWallet.noteRequired"));
      return;
    }
    if (balanceAfter !== null && balanceAfter < 0) {
      setError(t("adminWallet.insufficient"));
      return;
    }
    setIsSaving(true);
    try {
      const updated = await walletService.adjustUserWallet(user.id, {
        amount: signedAmount,
        note: note.trim(),
      });
      onAdjusted?.(user, updated);
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminWallet.saveError"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(readOnly ? "adminWallet.viewTitle" : "adminWallet.title")}
          </DialogTitle>
          <DialogDescription>
            {user?.name || user?.email} · {user?.email}
          </DialogDescription>
        </DialogHeader>

        <form
          id="wallet-adjust-form"
          onSubmit={handleSubmit}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3">
            <div>
              <p className="text-xs text-muted-foreground">{t("wallet.available")}</p>
              <p className="font-semibold tabular-nums" data-testid="admin-wallet-balance">
                {summary ? formatVnd(summary.balance, locale) : "…"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t("wallet.pending")}</p>
              <p className="font-semibold tabular-nums">
                {summary ? formatVnd(summary.pendingBalance, locale) : "…"}
              </p>
            </div>
          </div>

          {readOnly ? (
            <p className="text-sm text-muted-foreground">
              {t("adminWallet.readOnlyHint")}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2" role="radiogroup">
                {(["credit", "debit"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={direction === option}
                    onClick={() => setDirection(option)}
                    disabled={isSaving}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                      direction === option
                        ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                        : "border-border hover:border-primary/40 hover:bg-accent/40",
                    )}
                  >
                    {option === "credit" ? t("adminWallet.credit") : t("adminWallet.debit")}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <Label htmlFor="wallet-adjust-amount">{t("adminWallet.amountLabel")}</Label>
                <Input
                  id="wallet-adjust-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_ADJUSTMENT_AMOUNT}
                  step={1000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500000"
                  disabled={isSaving}
                />
                {balanceAfter !== null && (
                  <p
                    className={cn(
                      "text-xs tabular-nums",
                      balanceAfter < 0 ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {t("adminWallet.balanceAfter")} {formatVnd(balanceAfter, locale)}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="wallet-adjust-note">{t("adminWallet.noteLabel")}</Label>
                <Textarea
                  id="wallet-adjust-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={NOTE_MAX_LENGTH}
                  rows={3}
                  placeholder={t("adminWallet.notePlaceholder")}
                  disabled={isSaving}
                />
              </div>
            </>
          )}

          {error && (
            <p className="flex items-center gap-1.5 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </p>
          )}
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {t("adminWallet.close")}
          </Button>
          {!readOnly && (
            <Button type="submit" form="wallet-adjust-form" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("adminWallet.submit")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
