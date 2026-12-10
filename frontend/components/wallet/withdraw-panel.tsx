"use client";

import {
  AlertCircle,
  Banknote,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { BankAccountDialog } from "@/components/wallet/bank-account-dialog";
import {
  type PendingWithdrawal,
  WithdrawalCodeDialog,
} from "@/components/wallet/withdrawal-code-dialog";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { BankLogo } from "@/components/wallet/payment-logo";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import {
  bankLabel,
  maskAccountNumber,
  QUICK_WITHDRAWAL_AMOUNTS,
  WITHDRAWAL_STATUS_BADGE,
  WITHDRAWAL_STATUS_LABEL,
} from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type {
  BankAccount,
  Withdrawal,
  WithdrawalOptions,
} from "@/types/withdrawal";

// Asking to be paid out (phase2-data-model.md §3.3): pick a saved bank
// account and an amount, confirm with the code mailed for it, and the money
// leaves the balance at once — an admin transfers it by hand and marks it
// paid, or refuses it and it comes straight back. Drawn by /wallet/withdraw (clients) and /lawyer/withdraw
// (the portal), which only differ in the frame around it.
export function WithdrawPanel() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("withdrawal.title")} · LegalMateVN`);

  const [options, setOptions] = useState<WithdrawalOptions | null>(null);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [bankAccountId, setBankAccountId] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [editing, setEditing] = useState<BankAccount | null | "new">(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // Waiting for the emailed code (WithdrawalCodeDialog).
  const [pending, setPending] = useState<PendingWithdrawal | null>(null);

  const {
    items: history,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error: historyError,
    refetch,
  } = usePaginatedQuery<Withdrawal>({
    queryFn: withdrawalService.getWithdrawals,
  });

  useEffect(() => {
    let ignore = false;
    void reload(ignore);
    return () => {
      ignore = true;
    };
    // t only changes with the locale; the limits don't need a refetch then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function reload(ignore = false) {
    try {
      const [loaded, saved] = await Promise.all([
        withdrawalService.getWithdrawalOptions(),
        withdrawalService.getBankAccounts(),
      ]);
      if (ignore) return;
      setOptions(loaded);
      setAccounts(saved);
      setBankAccountId(
        (current) =>
          saved.find((account) => account.id === current)?.id ??
          saved.find((account) => account.isDefault)?.id ??
          saved[0]?.id ??
          null,
      );
    } catch (err: unknown) {
      if (!ignore) {
        setError(getApiErrorMessage(err) || t("withdrawal.loadError"));
      }
    }
  }

  const parsedAmount = Number(amount);
  // The backend decides; this only keeps the obvious cases off the wire.
  const canSubmit =
    !!options &&
    bankAccountId !== null &&
    Number.isInteger(parsedAmount) &&
    parsedAmount >= options.minAmount &&
    parsedAmount <= Math.min(options.availableBalance, options.remainingToday);

  // Step one: the backend checks the request and mails a code for it.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const account = accounts.find((item) => item.id === bankAccountId);
    if (!canSubmit || !account) return;
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      const sent = await withdrawalService.sendWithdrawalCode(
        account.id,
        parsedAmount,
      );
      setPending({
        bankAccountId: account.id,
        amount: parsedAmount,
        amountLabel: formatVnd(parsedAmount, locale),
        accountLabel: `${bankLabel(account.bankCode, account.bankName)} ${maskAccountNumber(account.accountNumber)}`,
        sent,
      });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("withdrawal.codeSendError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step two happened in the dialog: the request exists.
  const handleConfirmed = async (request: Withdrawal) => {
    setPending(null);
    setAmount("");
    setSuccess(
      interpolate(t("withdrawal.created"), {
        amount: formatVnd(request.amount, locale),
      }),
    );
    await Promise.all([reload(), refetch()]);
  };

  const handleCancel = async (request: Withdrawal) => {
    setError(null);
    try {
      await withdrawalService.cancelWithdrawal(request.id);
      await Promise.all([reload(), refetch()]);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("withdrawal.cancelError"));
    }
  };

  const handleRemoveAccount = async (account: BankAccount) => {
    setError(null);
    try {
      await withdrawalService.deleteBankAccount(account.id);
      await reload();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("bankAccount.removeError"));
    }
  };

  const handleMakeDefault = async (account: BankAccount) => {
    setError(null);
    try {
      await withdrawalService.updateBankAccount(account.id, {
        isDefault: true,
      });
      await reload();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("bankAccount.saveError"));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("withdrawal.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("withdrawal.subtitle")}
        </p>
      </div>

      {error && <ErrorBox message={error} />}

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {t("bankAccount.sectionTitle")}
          </h2>
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={() => setEditing("new")}
          >
            <Plus className="size-4" />
            {t("bankAccount.addButton")}
          </Button>
        </div>

        {accounts.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            {t("bankAccount.empty")}
          </p>
        ) : (
          <ul className="space-y-2" data-testid="bank-accounts">
            {accounts.map((account) => (
              <li key={account.id}>
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                    bankAccountId === account.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/40 hover:bg-accent/40",
                  )}
                >
                  <input
                    type="radio"
                    name="bank-account"
                    className="mt-1 accent-primary"
                    checked={bankAccountId === account.id}
                    onChange={() => setBankAccountId(account.id)}
                  />
                  <BankLogo
                    bankCode={account.bankCode}
                    bankName={account.bankName}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                      {bankLabel(account.bankCode, account.bankName)}
                      {account.isDefault && (
                        <Badge variant="outline" className="text-[11px]">
                          {t("bankAccount.defaultBadge")}
                        </Badge>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {maskAccountNumber(account.accountNumber)} ·{" "}
                      {account.accountHolderName}
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {!account.isDefault && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("bankAccount.makeDefault")}
                        onClick={() => void handleMakeDefault(account)}
                      >
                        <Check className="size-4" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("bankAccount.editTitle")}
                      onClick={() => setEditing(account)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("bankAccount.removeButton")}
                      onClick={() => void handleRemoveAccount(account)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-lg border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            {t("withdrawal.available")}{" "}
            <strong className="text-foreground" data-testid="withdraw-balance">
              {options ? formatVnd(options.availableBalance, locale) : "—"}
            </strong>
          </span>
          <span className="text-muted-foreground">
            {t("withdrawal.remainingToday")}{" "}
            <strong className="text-foreground">
              {options ? formatVnd(options.remainingToday, locale) : "—"}
            </strong>
          </span>
        </div>

        <div>
          <label
            htmlFor="withdraw-amount"
            className="mb-2 block text-sm font-semibold"
          >
            {t("withdrawal.amountLabel")}
          </label>
          <input
            id="withdraw-amount"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_WITHDRAWAL_AMOUNTS.map((quick) => (
              <Button
                key={quick}
                type="button"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => setAmount(String(quick))}
              >
                {formatVnd(quick, locale)}
              </Button>
            ))}
          </div>
          {options && (
            <p className="mt-2 text-xs text-muted-foreground">
              {interpolate(t("withdrawal.limitsHint"), {
                min: formatVnd(options.minAmount, locale),
                daily: formatVnd(options.dailyLimit, locale),
              })}
            </p>
          )}
        </div>

        {success && (
          <p
            className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
            role="status"
          >
            {success}
          </p>
        )}

        <Button
          type="submit"
          className="h-10 w-full sm:w-auto"
          disabled={!canSubmit || isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Banknote className="size-4" />
          )}
          {t("withdrawal.submit")}
        </Button>
      </form>

      <section className="rounded-lg border bg-card shadow-sm">
        <h2 className="border-b px-5 py-4 text-lg font-semibold">
          {t("withdrawal.historyTitle")}
        </h2>
        {historyError ? (
          <div className="p-5">
            <ErrorBox
              message={
                getApiErrorMessage(historyError) || t("withdrawal.loadError")
              }
            />
          </div>
        ) : isLoading && history.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : history.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("withdrawal.empty")}
          </p>
        ) : (
          <ul className="divide-y" data-testid="withdrawal-history">
            {history.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {formatVnd(request.amount, locale)}
                    {" · "}
                    {bankLabel(
                      request.bankSnapshot.bankCode,
                      request.bankSnapshot.bankName,
                    )}{" "}
                    {maskAccountNumber(request.bankSnapshot.accountNumber)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {/* The same LMW code is in the bank transfer note, so
                        the owner can match the bank's SMS to this request. */}
                    {interpolate(t("withdrawal.requestCode"), {
                      code: request.code,
                    })}
                    {" · "}
                    {formatDateTime(request.createdAt, locale)}
                    {request.payoutReference && ` · ${request.payoutReference}`}
                  </p>
                  {request.adminNote && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {request.adminNote}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant="outline"
                    className={WITHDRAWAL_STATUS_BADGE[request.status]}
                  >
                    {t(WITHDRAWAL_STATUS_LABEL[request.status])}
                  </Badge>
                  {request.status === "pending" && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => void handleCancel(request)}
                    >
                      {t("withdrawal.cancelButton")}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}

      {pending && (
        <WithdrawalCodeDialog
          key={pending.sent.expiresAt}
          pending={pending}
          onClose={() => setPending(null)}
          onConfirmed={(request) => void handleConfirmed(request)}
        />
      )}

      <BankAccountDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        account={editing}
        onClose={() => setEditing(null)}
        onSaved={() => void reload()}
      />
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <p
      className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
      role="alert"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}
