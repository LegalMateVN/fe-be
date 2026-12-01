"use client";

import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarCheck,
  CalendarClock,
  Eye,
  FileText,
  Flag,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  PiggyBank,
  Tags,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { useTranslation } from "@/hooks/use-translation";
import type { ChatLink } from "@/types/chat";

// The portal page each link opens, by path, for its icon — the same icons
// as the lawyer portal's and the admin area's menus. Anything else gets a
// generic page icon.
const ICONS: [RegExp, typeof FileText][] = [
  [/^\/lawyer\/consultations(\/|$)/, CalendarCheck],
  [/^\/lawyer\/earnings(\/|$)/, PiggyBank],
  [/^\/lawyer\/wallet(\/|$)/, Wallet],
  [/^\/lawyer\/withdraw(\/|$)/, Banknote],
  [/^\/lawyer\/services(\/|$)/, ListChecks],
  [/^\/lawyer\/schedule(\/|$)/, CalendarClock],
  [/^\/lawyer\/preview(\/|$|\?)/, Eye],
  [/^\/admin\/dashboard(\/|$)/, LayoutDashboard],
  [/^\/admin\/users(\/|$|\?)/, Users],
  [/^\/admin\/lawyers(\/|$|\?)/, BadgeCheck],
  [/^\/admin\/consultations(\/|$|\?)/, CalendarClock],
  [/^\/admin\/reports(\/|$|\?)/, Flag],
  [/^\/admin\/finance(\/|$)/, TrendingUp],
  [/^\/admin\/withdrawals(\/|$|\?)/, Banknote],
  [/^\/admin\/documents(\/|$)/, FileText],
  [/^\/admin\/questions(\/|$)/, HelpCircle],
  [/^\/admin\/practice-areas(\/|$)/, Tags],
];

function iconFor(href: string): typeof FileText {
  return ICONS.find(([pattern]) => pattern.test(href))?.[1] ?? FileText;
}

// The "Xem chi tiết" cards under a "staff_data" answer (a lawyer or an
// admin asking about their data, staff-ai-assistant.md): the pages the
// numbers came from, so they can check them or act there — the assistant
// itself only reads. The backend keeps only portal paths (chat-links.ts),
// so each one opens in place; a panel over the page gets out of its way on
// its own (lib/in-page-link.ts).
export function AnswerLinks({ links }: { links: ChatLink[] }) {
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
