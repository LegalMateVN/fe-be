"use client";

import {
  BadgeCheck,
  BookOpenText,
  Bot,
  CalendarCheck,
  Check,
  ChevronDown,
  LockKeyhole,
  MessagesSquare,
  UserRoundSearch,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";

import { SectionHeading } from "@/components/home/home-shared";
import { SuggestedQuestions } from "@/components/suggested-questions";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";

type Item = { icon: LucideIcon; title: TranslationKey; desc: TranslationKey };

const TRUST_ITEMS: Item[] = [
  { icon: BadgeCheck, title: "home.why1Title", desc: "home.why1Desc" },
  { icon: BookOpenText, title: "home.why2Title", desc: "home.why2Desc" },
  { icon: Wallet, title: "home.why3Title", desc: "home.why3Desc" },
  { icon: LockKeyhole, title: "home.why4Title", desc: "home.why4Desc" },
];

const STEPS: Item[] = [
  { icon: Bot, title: "home.step1Title", desc: "home.step1Desc" },
  { icon: UserRoundSearch, title: "home.step2Title", desc: "home.step2Desc" },
  { icon: CalendarCheck, title: "home.step3Title", desc: "home.step3Desc" },
  { icon: MessagesSquare, title: "home.step4Title", desc: "home.step4Desc" },
];

const AI_POINTS: TranslationKey[] = [
  "home.aiPoint1",
  "home.aiPoint2",
  "home.aiPoint3",
];


const FAQS: { q: TranslationKey; a: TranslationKey }[] = [
  { q: "home.faq1Q", a: "home.faq1A" },
  { q: "home.faq2Q", a: "home.faq2A" },
  { q: "home.faq3Q", a: "home.faq3A" },
  { q: "home.faq4Q", a: "home.faq4A" },
  { q: "home.faq5Q", a: "home.faq5A" },
  { q: "home.faq6Q", a: "home.faq6A" },
];

export function WhySection({
  verifiedLawyerCount,
}: {
  verifiedLawyerCount: number | null;
}) {
  const { t } = useTranslation();

  return (
    <section className="pt-16 pb-16 sm:pt-20 sm:pb-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div className="relative">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image
              src="/images/lawyer-portrait.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="object-cover"
            />
          </div>
          <div className="absolute -bottom-6 left-6 flex items-center gap-3 rounded-2xl bg-card px-5 py-4 shadow-xl ring-1 ring-border">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <BadgeCheck className="size-6" />
            </span>
            <span>
              <span className="block text-2xl font-bold">
                {verifiedLawyerCount ?? "–"}
              </span>
              <span className="block text-sm text-muted-foreground">
                {t("home.statLawyers")}
              </span>
            </span>
          </div>
        </div>

        <div>
          <SectionHeading
            align="left"
            eyebrow={t("home.whyEyebrow")}
            title={t("home.whyTitle")}
          />
          <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2">
            {TRUST_ITEMS.map(({ icon: Icon, title, desc }) => (
              <div key={title}>
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{t(title)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t(desc)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function AssistantSection({
  onAskSample,
  onOpenAssistant,
}: {
  onAskSample: (question: string) => void;
  onOpenAssistant: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div>
          <SectionHeading
            align="left"
            eyebrow={t("home.aiEyebrow")}
            title={t("home.aiTitle")}
            subtitle={t("home.aiSubtitle")}
          />
          <ul className="mt-8 space-y-3">
            {AI_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Check className="size-3.5 text-primary" />
                </span>
                <span className="text-sm sm:text-base">{t(point)}</span>
              </li>
            ))}
          </ul>
          <Button
            size="lg"
            onClick={onOpenAssistant}
            className="mt-8 h-11 px-5"
          >
            <Bot className="size-5" />
            {t("home.aiOpen")}
          </Button>
        </div>

        {/* Disappears when no legal document has been ingested yet. */}
        <SuggestedQuestions
          size="lg"
          count={4}
          title={t("home.aiSamplesLabel")}
          onPick={onAskSample}
          className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-8"
        />
      </div>
    </section>
  );
}

export function StepsSection() {
  const { t } = useTranslation();

  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-border bg-muted/40 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t("home.stepsEyebrow")} title={t("home.stepsTitle")} />
        <ol className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, desc }, index) => (
            <li
              key={title}
              className="relative rounded-2xl border border-border bg-card p-6"
            >
              <span className="absolute top-5 right-6 text-4xl font-bold text-primary/10">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                <Icon className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(desc)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FaqSection({
  canUseAssistant,
  onOpenAssistant,
}: {
  canUseAssistant: boolean;
  onOpenAssistant: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section id="faq" className="scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <SectionHeading
            align="left"
            eyebrow={t("home.faqEyebrow")}
            title={t("home.faqTitle")}
          />
          {canUseAssistant && (
            <Button
              size="lg"
              onClick={onOpenAssistant}
              className="mt-6 h-11 px-5"
            >
              <Bot className="size-5" />
              {t("home.aiOpen")}
            </Button>
          )}
        </div>
        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {FAQS.map(({ q, a }) => (
            <details key={q} className="group px-5 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium [&::-webkit-details-marker]:hidden">
                {t(q)}
                <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-5 text-sm leading-relaxed text-muted-foreground">
                {t(a)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
