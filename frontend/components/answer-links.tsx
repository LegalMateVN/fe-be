"use client";

import {
  ArrowRight,
  Banknote,
  CalendarCheck,
  CalendarClock,
  Eye,
  FileText,
  ListChecks,
  PiggyBank,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { useTranslation } from "@/hooks/use-translation";
import type { ChatLink } from "@/types/chat";

// The portal page each link opens, by path, for its icon — the same icons
// as the lawyer portal's menu. Anything else gets a generic page icon.
const ICONS: [RegExp, typeof FileText][] = [
  [/^\/lawyer\/consultations(\/|$)/, CalendarCheck],
  [/^\/lawyer\/earnings(\/|$)/, PiggyBank],
  [/^\/lawyer\/wallet(\/|$)/, Wallet],
  [/^\/lawyer\/withdraw(\/|$)/, Banknote],
  [/^\/lawyer\/services(\/|$)/, ListChecks],
  [/^\/lawyer\/schedule(\/|$)/, CalendarClock],
  [/^\/lawyer\/preview(\/|$|\?)/, Eye],
];

function iconFor(href: string): typeof FileText {
  return ICONS.find(([pattern]) => pattern.test(href))?.[1] ?? FileText;
}

// The "Xem chi tiết" cards under a "staff_data" answer (a lawyer asking
// about their own data, staff-ai-assistant.md): the pages the numbers came
// from, so the lawyer can check them or act there — the assistant itself
// only reads. The backend keeps only portal paths (chat-links.ts), so each
// one opens in place. `onNavigate` lets the floating panel get out of the
// way on a phone, where it covers the page.
export function AnswerLinks({
  links,
  onNavigate,
}: {
  links: ChatLink[];
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section data-testid="answer-links" className="mt-3 space-y-2">
      <p className="text-sm font-medium text-muted-foreground">
        {t("staffAssistant.seeDetails")}
      </p>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => {
          const Icon = iconFor(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              className="group flex max-w-full items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <Icon className="size-4 shrink-0 text-primary" />
              <span className="truncate">{link.label}</span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
