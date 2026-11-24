import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  FileCheck2,
  MessagesSquare,
  PiggyBank,
  Search,
  UserPlus,
  Wallet,
  Zap,
} from "lucide-react";

import type { TranslationKey } from "@/lib/i18n/translations";

// The user guide (/guide): topics of a few steps each, every step a real
// screenshot with the place to click boxed in red and numbered. The
// screenshots are taken by guide-capture/ (see its README) from the demo
// data and saved as public/guide/web/<topic>-<step>.jpg; the app has its
// own set. Text lives in the translations as guide.<topic>.title /
// .summary / .s<step>; **bold** marks a button or a menu item.

export type GuideAudience = "client" | "lawyer";

export interface GuideTopic {
  slug: string;
  audience: GuideAudience;
  icon: LucideIcon;
  steps: number;
}

export const GUIDE_TOPICS: GuideTopic[] = [
  { slug: "account", audience: "client", icon: UserPlus, steps: 3 },
  { slug: "assistant", audience: "client", icon: Bot, steps: 3 },
  { slug: "topup", audience: "client", icon: Wallet, steps: 3 },
  { slug: "find-lawyer", audience: "client", icon: Search, steps: 2 },
  { slug: "booking", audience: "client", icon: CalendarPlus, steps: 3 },
  { slug: "instant", audience: "client", icon: Zap, steps: 2 },
  { slug: "during", audience: "client", icon: MessagesSquare, steps: 3 },
  { slug: "after", audience: "client", icon: FileCheck2, steps: 4 },
  { slug: "withdraw", audience: "client", icon: Banknote, steps: 2 },
  { slug: "lawyer-signup", audience: "lawyer", icon: BriefcaseBusiness, steps: 3 },
  { slug: "lawyer-services", audience: "lawyer", icon: CalendarCheck, steps: 2 },
  { slug: "lawyer-consultations", audience: "lawyer", icon: ClipboardCheck, steps: 3 },
  { slug: "lawyer-earnings", audience: "lawyer", icon: PiggyBank, steps: 2 },
];

export const GUIDE_INDEX_HREF = "/guide";

export function guideHref(slug: string): string {
  return `/guide/${slug}`;
}

export function findGuideTopic(slug: string): GuideTopic | undefined {
  return GUIDE_TOPICS.find((topic) => topic.slug === slug);
}

export function guideTitleKey(topic: GuideTopic): TranslationKey {
  return `guide.${topic.slug}.title` as TranslationKey;
}

export function guideSummaryKey(topic: GuideTopic): TranslationKey {
  return `guide.${topic.slug}.summary` as TranslationKey;
}

export function guideStepKey(topic: GuideTopic, step: number): TranslationKey {
  return `guide.${topic.slug}.s${step}` as TranslationKey;
}

export function guideStepImage(topic: GuideTopic, step: number): string {
  return `/guide/web/${topic.slug}-${step}.jpg`;
}

// "Bấm **Đăng ký**" → ["Bấm ", {bold: "Đăng ký"}].
export function splitBold(text: string): (string | { bold: string })[] {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((part, index) => (index % 2 === 1 ? { bold: part } : part))
    .filter((part) => part !== "");
}
