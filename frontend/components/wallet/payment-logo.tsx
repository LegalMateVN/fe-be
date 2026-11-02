"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { bankLabel, bankLogoUrl } from "@/lib/withdrawal";
import type { PaymentProvider } from "@/types/topup";

// A bank's mark, from the VietQR directory. The logos are dark-on-
// transparent, so they sit on a white tile in both themes; a bank we have
// no logo for (or a CDN that cannot be reached) falls back to its initials,
// which keeps every row the same size.
export function BankLogo({
  bankCode,
  bankName,
  className,
}: {
  bankCode: string;
  bankName: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = bankLogoUrl(bankCode);
  const label = bankLabel(bankCode, bankName);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-8 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white",
        className,
      )}
    >
      {url && !failed ? (
        // A plain <img>: a third-party mark on someone else's CDN, shown
        // at 48px — nothing for next/image to optimise, and it would need
        // the domain in next.config just to draw it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-0.5"
        />
      ) : (
        <span className="text-[10px] font-semibold text-slate-600">
          {label.slice(0, 4).toUpperCase()}
        </span>
      )}
    </span>
  );
}

// The gateways' own marks are drawn rather than fetched: neither has a
// directory to hotlink the way banks do, and a wordmark in the brand's
// colour reads the same without depending on anyone's CDN.
const PROVIDER_BRAND: Record<
  PaymentProvider,
  { label: string; className: string }
> = {
  payos: { label: "payOS", className: "bg-emerald-600" },
  momo: { label: "MoMo", className: "bg-[#a50064]" },
};

export function ProviderLogo({
  provider,
  className,
}: {
  provider: PaymentProvider;
  className?: string;
}) {
  const brand = PROVIDER_BRAND[provider];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-8 w-12 shrink-0 items-center justify-center rounded-md text-xs font-bold tracking-tight text-white",
        brand.className,
        className,
      )}
    >
      {brand.label}
    </span>
  );
}
