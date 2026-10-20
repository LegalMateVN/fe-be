"use client";

import {
  Bot,
  CalendarCheck,
  ChevronRight,
  MessagesSquare,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { HeroBackdrop } from "@/components/home/hero-backdrop";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

interface CtaTile {
  icon: LucideIcon;
  title: string;
  desc: string;
  onClick: () => void;
  className: string;
  iconClassName: string;
}

export function HeroSection({
  verifiedLawyerCount,
  practiceAreaCount,
  canUseAssistant,
  onInstantConsult,
  onBook,
  onAskAssistant,
}: {
  verifiedLawyerCount: number | null;
  practiceAreaCount: number | null;
  canUseAssistant: boolean;
  onInstantConsult: () => void;
  onBook: () => void;
  onAskAssistant: () => void;
}) {
  const { t } = useTranslation();

  const stats = [
    { value: verifiedLawyerCount, label: t("home.statLawyers") },
    { value: practiceAreaCount, label: t("home.statPracticeAreas") },
    { value: "24/7", label: t("home.statAi") },
  ];

  // The three ways in, from the project spec: talk to an online lawyer
  // now, book one for later, or ask the AI assistant.
  const tiles: CtaTile[] = [
    {
      icon: MessagesSquare,
      title: t("home.ctaInstantTitle"),
      desc: t("home.ctaInstantDesc"),
      onClick: onInstantConsult,
      className: "bg-red-800 text-white hover:bg-red-900",
      iconClassName: "bg-white/15 text-white",
    },
    {
      icon: CalendarCheck,
      title: t("home.ctaBookTitle"),
      desc: t("home.ctaBookDesc"),
      onClick: onBook,
      className: "bg-amber-400 text-red-950 hover:bg-amber-300",
      iconClassName: "bg-red-950/10 text-red-950",
    },
    ...(canUseAssistant
      ? [
          {
            icon: Bot,
            title: t("home.ctaAiTitle"),
            desc: t("home.ctaAiDesc"),
            onClick: onAskAssistant,
            className: "bg-red-600 text-white hover:bg-red-700",
            iconClassName: "bg-white/15 text-white",
          },
        ]
      : []),
  ];

  return (
    <section className="relative">
      <HeroBackdrop>
        {(slideControls) => (
          <div className="mx-auto max-w-7xl px-4 pt-16 pb-24 sm:px-6 sm:pt-20 sm:pb-28 lg:pt-24 lg:pb-32">
            <div className="max-w-2xl text-white">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur sm:text-sm">
                <ShieldCheck className="size-4" />
                {t("home.heroBadge")}
              </span>
              <h1 className="mt-5 text-4xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                {t("home.heroTitle")}{" "}
                <span className="text-amber-300">{t("home.heroTitleHighlight")}</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-white/85 sm:text-lg">
                {t("home.heroSubtitle")}
              </p>

              <dl className="mt-8 grid max-w-lg grid-cols-3 divide-x divide-white/20">
                {stats.map((stat) => (
                  <div key={stat.label} className="px-4 first:pl-0">
                    <dt className="sr-only">{stat.label}</dt>
                    <dd className="text-2xl font-bold tracking-tight sm:text-3xl">
                      {stat.value ?? "–"}
                    </dd>
                    <dd className="mt-1 text-xs text-white/75 sm:text-sm">
                      {stat.label}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-10">{slideControls}</div>
            </div>
          </div>
        )}
      </HeroBackdrop>

      {/* Overlaps the bottom of the banner, like the reference design. */}
      <div className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:-mt-16 sm:px-6">
        <div
          className={cn(
            "grid grid-cols-1 overflow-hidden rounded-2xl shadow-2xl shadow-red-950/25",
            tiles.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
          )}
        >
          {tiles.map(({ icon: Icon, title, desc, onClick, className, iconClassName }) => (
            <button
              key={title}
              type="button"
              onClick={onClick}
              className={cn(
                "group flex items-center gap-4 px-5 py-5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none focus-visible:ring-inset sm:py-6 lg:px-7",
                className,
              )}
            >
              <span
                className={cn(
                  "flex size-12 shrink-0 items-center justify-center rounded-xl",
                  iconClassName,
                )}
              >
                <Icon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold">{title}</span>
                <span className="block text-sm opacity-80">{desc}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
