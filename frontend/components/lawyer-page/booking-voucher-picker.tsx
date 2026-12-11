"use client";

import { AlertCircle, Loader2, Plus, TicketPercent } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { claimVoucher, getVoucherOptions } from "@/services/voucher.service";
import type { ConsultationMode } from "@/types/consultation";
import type { VoucherOption } from "@/types/voucher";

type OptionsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: VoucherOption[] };

// The voucher part of the booking step (accountant-voucher.md § B4 step 4):
// the client's vouchers with what each takes off this hire, the biggest
// discount picked for them to start with, and a field for a code they were
// given. What it takes off is only a preview: booking works it out again.
export function BookingVoucherPicker({
  serviceId,
  mode,
  selected,
  onChange,
  disabled,
}: {
  serviceId: number;
  mode: ConsultationMode;
  selected: VoucherOption | null;
  onChange: (voucher: VoucherOption | null) => void;
  disabled?: boolean;
}) {
  const { t, locale } = useTranslation();
  const [options, setOptions] = useState<OptionsState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  // The voucher to pick once the list comes back: the best one at first,
  // a code just added after that.
  const [pickId, setPickId] = useState<number | "best">("best");
  const [code, setCode] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    getVoucherOptions({ serviceId, mode })
      .then((result) => {
        if (ignore) return;
        setOptions({ status: "ready", items: result.items });
        const usable = result.items.filter((item) => item.unusableReason === null);
        const pick =
          pickId === "best" ? usable[0] : usable.find((item) => item.id === pickId);
        if (pick) onChange(pick);
      })
      .catch(() => !ignore && setOptions({ status: "error" }));
    return () => {
      ignore = true;
    };
    // onChange and pickId are read when the list arrives, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId, mode, version]);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    const typed = code.trim();
    if (!typed || isAdding) return;
    setAddError(null);
    setIsAdding(true);
    try {
      const voucher = await claimVoucher(typed);
      setCode("");
      setPickId(voucher.id);
      setVersion((value) => value + 1);
    } catch (err: unknown) {
      setAddError(getApiErrorMessage(err) || t("voucherWallet.addError"));
    } finally {
      setIsAdding(false);
    }
  };

  const reasonText = (option: VoucherOption): string => {
    switch (option.unusableReason) {
      case "notStarted":
        return interpolate(t("bookingVoucher.reason.notStarted"), {
          date: formatDateTime(option.startsAt, locale),
        });
      case "minPrice":
        return interpolate(t("bookingVoucher.reason.minPrice"), {
          amount: formatVnd(option.minPrice, locale),
        });
      case "over":
        return t("bookingVoucher.reason.over");
      case "mode":
        return t("bookingVoucher.reason.mode");
      case "firstBookingOnly":
        return t("bookingVoucher.reason.firstBookingOnly");
      default:
        return "";
    }
  };

  const items = options.status === "ready" ? options.items : [];
  const bestId = items.find((item) => item.unusableReason === null)?.id;

  return (
    <div className="space-y-2 rounded-xl border p-3 text-sm" data-testid="booking-vouchers">
      <p className="flex items-center gap-1.5 font-medium">
        <TicketPercent className="size-4 text-primary" />
        {t("bookingVoucher.title")}
      </p>

      {options.status === "loading" && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          {t("bookingVoucher.loading")}
        </p>
      )}
      {options.status === "error" && (
        <p className="text-xs text-muted-foreground">{t("bookingVoucher.loadError")}</p>
      )}

      {options.status === "ready" && (
        <div className="max-h-48 space-y-1.5 overflow-y-auto" role="radiogroup">
          {items.length === 0 && (
            <p className="text-xs text-muted-foreground">{t("bookingVoucher.empty")}</p>
          )}
          {items.map((option) => {
            const usable = option.unusableReason === null;
            const checked = selected?.id === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={!usable || disabled}
                onClick={() => onChange(option)}
                data-testid="booking-voucher-option"
                className={cn(
                  "flex w-full items-start justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
                  checked
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-primary/40",
                  !usable && "cursor-not-allowed opacity-60 hover:border-border",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{option.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {option.code && <span className="font-mono">{option.code} · </span>}
                    {usable
                      ? interpolate(t("voucherWallet.expiresAt"), {
                          date: formatDateTime(option.endsAt, locale),
                        })
                      : reasonText(option)}
                  </span>
                </span>
                {usable && (
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      −{formatVnd(option.discountAmount, locale)}
                    </span>
                    {option.id === bestId && items.length > 1 && (
                      <span className="block text-[11px] text-muted-foreground">
                        {t("bookingVoucher.best")}
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
          {items.some((item) => item.unusableReason === null) && (
            <button
              type="button"
              role="radio"
              aria-checked={selected === null}
              disabled={disabled}
              onClick={() => onChange(null)}
              className={cn(
                "w-full rounded-lg border px-3 py-2 text-left text-muted-foreground transition-colors",
                selected === null
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:border-primary/40",
              )}
            >
              {t("bookingVoucher.none")}
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex gap-2 pt-1">
        <Input
          aria-label={t("voucherWallet.codeLabel")}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={t("voucherWallet.codePlaceholder")}
          maxLength={32}
          autoComplete="off"
          disabled={disabled}
          className="h-9 font-mono uppercase placeholder:font-sans placeholder:normal-case"
          data-testid="booking-voucher-code"
        />
        <Button
          type="submit"
          variant="outline"
          className="h-9"
          disabled={!code.trim() || isAdding || disabled}
        >
          {isAdding ? <Loader2 className="animate-spin" /> : <Plus />}
          {t("bookingVoucher.addCode")}
        </Button>
      </form>
      {addError && (
        <p className="flex items-start gap-2 text-xs text-destructive" role="alert">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          {addError}
        </p>
      )}
    </div>
  );
}
