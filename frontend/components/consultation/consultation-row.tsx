"use client";

import { CalendarClock } from "lucide-react";
import Link from "next/link";

import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ConsultationStatus } from "@/types/consultation";

// One consultation in a list, for either side: who it's with, what, when,
// and the amount that matters to the reader.
export function ConsultationRow({
  href,
  name,
  avatarUrl,
  serviceName,
  time,
  status,
  amountLabel,
  amount,
  note,
}: {
  href: string;
  name: string;
  avatarUrl: string | null;
  serviceName: string;
  time: string;
  status: ConsultationStatus;
  amountLabel: string;
  amount: string;
  // An extra line, e.g. the answer deadline of a request.
  note?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        data-testid="consultation-row"
        className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Avatar className="size-10 shrink-0">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
            <AvatarFallback className="bg-primary/10 font-semibold text-primary">
              {name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{name}</span>
              <ConsultationStatusBadge status={status} />
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{serviceName}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm">
              <CalendarClock className="size-4 shrink-0 text-primary" />
              {time}
            </p>
            {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-2 pl-13 sm:block sm:pl-0 sm:text-right">
          <p className="text-xs text-muted-foreground">{amountLabel}</p>
          <p className="font-semibold tabular-nums">{amount}</p>
        </div>
      </Link>
    </li>
  );
}
