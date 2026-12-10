import { formatVnd } from "@/lib/booking-slots";
import {
  interpolate,
  type Locale,
  type TranslationKey,
} from "@/lib/i18n/translations";
import { lawyerEarning } from "@/lib/lawyer-schedule";
import type { NewLawyerFee } from "@/types/lawyer";

// The new-lawyer fee (accountant-voucher.md § B8 L1): a lower platform fee
// for a lawyer's first days, fixed for every consultation a client hires
// them for in that time.

// "14:00 12/12", always in Vietnam time like every deadline on the site.
export function formatFeeEnd(value: string, locale: Locale): string {
  const parts = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Ho_Chi_Minh",
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")} ${part("day")}/${part("month")}`;
}

// A consultation hired while the new-lawyer fee ran (no other fee
// promotion exists yet; L2 will add its own label).
export function hasNewLawyerFee(row: {
  platformFeePercent: number;
  standardFeePercent: number;
}): boolean {
  return row.platformFeePercent < row.standardFeePercent;
}

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownTo(endsAt: string, now: number): Countdown | null {
  const left = new Date(endsAt).getTime() - now;
  if (!(left > 0)) return null;
  const total = Math.floor(left / 1000);
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

// "93%" from a fee of 7%: what the lawyer keeps, for the services page.
export function keepPercent(feePercent: number): string {
  return `${Math.round((100 - feePercent) * 100) / 100}%`;
}

// "7% · ưu đãi thành viên mới" or "10%": the fee one consultation was
// charged, on the earnings page and the consultation's own page.
export function feeLabel(
  row: { platformFeePercent: number; standardFeePercent: number },
  t: (key: TranslationKey) => string,
): string {
  return interpolate(
    t(hasNewLawyerFee(row) ? "newLawyerFee.feePromo" : "newLawyerFee.fee"),
    { percent: row.platformFeePercent },
  );
}

// "Bạn nhận được 465.000đ (93%) đến 14:00 12/12, sau đó 450.000đ (90%)"
// while the new-lawyer fee runs, else "Bạn nhận được 450.000đ (90%)".
export function youReceiveText(
  price: number,
  rules: { platformFeePercent: number; newLawyerFee: NewLawyerFee | null },
  t: (key: TranslationKey) => string,
  locale: Locale,
): string {
  const standard = rules.platformFeePercent;
  const after = {
    after: formatVnd(lawyerEarning(price, standard), locale),
    afterKeep: keepPercent(standard),
  };
  const promo = rules.newLawyerFee;
  if (!promo) {
    return interpolate(t("newLawyerFee.youReceive"), {
      amount: after.after,
      keep: after.afterKeep,
    });
  }
  return interpolate(t("newLawyerFee.youReceivePromo"), {
    amount: formatVnd(lawyerEarning(price, promo.percent), locale),
    keep: keepPercent(promo.percent),
    endsAt: formatFeeEnd(promo.endsAt, locale),
    ...after,
  });
}
