import { formatVnd } from "@/lib/booking-slots";
import {
  interpolate,
  type Locale,
  type TranslationKey,
} from "@/lib/i18n/translations";
import { lawyerEarning } from "@/lib/lawyer-schedule";
import type { FeePromotionOffer, NewLawyerFee } from "@/types/lawyer";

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

// A consultation hired at a lower fee: the new-lawyer fee or a fee
// programme (L2, which also names itself).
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

// "7% · ưu đãi thành viên mới", "5% · Tháng đất đai" or "10%": the fee
// one consultation was charged, on the earnings page and the
// consultation's own page.
export function feeLabel(
  row: {
    platformFeePercent: number;
    standardFeePercent: number;
    feePromotionName?: string | null;
  },
  t: (key: TranslationKey) => string,
): string {
  if (row.feePromotionName) {
    return interpolate(t("feePromotion.feeNamed"), {
      percent: row.platformFeePercent,
      name: row.feePromotionName,
    });
  }
  return interpolate(
    t(hasNewLawyerFee(row) ? "newLawyerFee.feePromo" : "newLawyerFee.fee"),
    { percent: row.platformFeePercent },
  );
}

// One lower fee running for the lawyer: the new-lawyer fee (no name) or a
// fee programme.
interface LowerFee {
  percent: number;
  endsAt: string;
  name: string | null;
  remaining: number | null;
}

// Every lower fee running, the one a client is charged now first (the
// backend's hireFee order: lowest, the new-lawyer fee on a tie, then the
// soonest to end).
export function lowerFees(rules: {
  newLawyerFee: NewLawyerFee | null;
  feePromotions?: FeePromotionOffer[];
}): LowerFee[] {
  const all: LowerFee[] = [
    ...(rules.newLawyerFee
      ? [{ ...rules.newLawyerFee, name: null, remaining: null }]
      : []),
    ...(rules.feePromotions ?? [])
      .filter((offer) => offer.remaining !== 0)
      .map((offer) => ({
        percent: offer.percent,
        endsAt: offer.endsAt,
        name: offer.name,
        remaining: offer.remaining,
      })),
  ];
  return all.sort(
    (a, b) =>
      a.percent - b.percent ||
      (a.name === null ? -1 : b.name === null ? 1 : 0) ||
      new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime(),
  );
}

// "Bạn nhận được 465.000đ (93%) đến 14:00 12/12, sau đó 450.000đ (90%)"
// while a lower fee runs (a programme names itself, and says how many
// consultations are left at it), else "Bạn nhận được 450.000đ (90%)".
// "After" is the next lower fee still running then, or the standard one.
export function youReceiveText(
  price: number,
  rules: {
    platformFeePercent: number;
    newLawyerFee: NewLawyerFee | null;
    feePromotions?: FeePromotionOffer[];
  },
  t: (key: TranslationKey) => string,
  locale: Locale,
): string {
  const [best, ...rest] = lowerFees(rules);
  const money = (percent: number) => ({
    amount: formatVnd(lawyerEarning(price, percent), locale),
    keep: keepPercent(percent),
  });
  if (!best) {
    return interpolate(
      t("newLawyerFee.youReceive"),
      money(rules.platformFeePercent),
    );
  }
  const end = new Date(best.endsAt).getTime();
  const next = rest.find((fee) => new Date(fee.endsAt).getTime() > end);
  const after = money(next?.percent ?? rules.platformFeePercent);
  const params = {
    ...money(best.percent),
    endsAt: formatFeeEnd(best.endsAt, locale),
    after: after.amount,
    afterKeep: after.keep,
    name: best.name ?? "",
    remaining: best.remaining ?? 0,
  };
  if (best.name === null) {
    return interpolate(t("newLawyerFee.youReceivePromo"), params);
  }
  return interpolate(
    t(
      best.remaining === null
        ? "feePromotion.youReceive"
        : "feePromotion.youReceiveLimited",
    ),
    params,
  );
}
