"use client";

import {
  BadgeCheck,
  BriefcaseBusiness,
  CalendarCheck,
  MapPin,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  SectionHeading,
  nameInitials,
  practiceAreaName,
} from "@/components/home/home-shared";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import { getLawyerDirectory } from "@/services/lawyer-directory.service";
import type { LawyerDirectoryItem } from "@/types/lawyer";
import type { PracticeArea } from "@/types/practice-area";

const PAGE_SIZE = 8;

// Tagged with the request it answers, so a filter change shows the
// skeleton until its own response arrives (no setState inside the effect).
type LoadResult =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; items: LawyerDirectoryItem[] };

export function LawyersSection({
  areas,
  selectedArea,
  onSelectArea,
}: {
  areas: PracticeArea[] | null;
  selectedArea: string | null;
  onSelectArea: (slug: string | null) => void;
}) {
  const { t, locale } = useTranslation();
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${selectedArea ?? ""}#${reloadKey}`;
  const [result, setResult] = useState<LoadResult | null>(null);
  const state =
    result && result.key === requestKey ? result : { status: "loading" as const };

  useEffect(() => {
    let cancelled = false;
    getLawyerDirectory({
      page: 1,
      limit: PAGE_SIZE,
      practiceArea: selectedArea ?? undefined,
    })
      .then(({ items }) => {
        if (!cancelled) setResult({ key: requestKey, status: "ready", items });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, status: "error" });
      });
    return () => {
      cancelled = true;
    };
    // requestKey already covers selectedArea and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const chips: { slug: string | null; label: string }[] = [
    { slug: null, label: t("common.all") },
    ...(areas ?? []).map((area) => ({
      slug: area.slug,
      label: practiceAreaName(area, locale),
    })),
  ];

  return (
    <section
      id="lawyers"
      className="scroll-mt-20 border-y border-border bg-muted/40 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading
          eyebrow={t("home.lawyersEyebrow")}
          title={t("home.lawyersTitle")}
          subtitle={t("home.lawyersSubtitle")}
        />

        <div className="-mx-4 mt-10 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap sm:justify-center">
            {chips.map((chip) => (
              <button
                key={chip.slug ?? "all"}
                type="button"
                onClick={() => onSelectArea(chip.slug)}
                aria-pressed={selectedArea === chip.slug}
                className={cn(
                  "h-9 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  selectedArea === chip.slug
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          {state.status === "loading" && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-80 rounded-2xl" />
              ))}
            </div>
          )}

          {state.status === "error" && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="text-muted-foreground">{t("home.lawyersError")}</p>
              <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                {t("home.retry")}
              </Button>
            </div>
          )}

          {state.status === "ready" && state.items.length === 0 && (
            <p className="py-12 text-center text-muted-foreground">
              {selectedArea ? t("home.lawyersEmpty") : t("home.lawyersEmptyAll")}
            </p>
          )}

          {state.status === "ready" && state.items.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {state.items.map((lawyer) => (
                <LawyerCard key={lawyer.slug} lawyer={lawyer} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// Also used by the profile page's "same practice area" list. The whole
// card opens the profile (the name's link is stretched over it); the
// button jumps straight to the booking panel.
export function LawyerCard({ lawyer }: { lawyer: LawyerDirectoryItem }) {
  const { t, locale } = useTranslation();
  const fullName = `${t("home.lawyerPrefix")} ${lawyer.name}`;
  const href = `/lawyers/${lawyer.slug}`;

  return (
    <article className="group relative flex flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5">
      <div className="flex items-start gap-4">
        <Avatar className="size-16 ring-4 ring-primary/5">
          {lawyer.avatarUrl && (
            <AvatarImage src={lawyer.avatarUrl} alt={lawyer.name} />
          )}
          <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
            {nameInitials(lawyer.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1">
            <h3 className="line-clamp-2 leading-snug font-semibold">
              <Link
                href={href}
                className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-primary"
              >
                {fullName}
              </Link>
            </h3>
            <BadgeCheck
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-label={t("home.lawyerVerified")}
            />
          </div>
          {lawyer.lawFirm && (
            <p
              className="truncate text-sm text-muted-foreground"
              title={lawyer.lawFirm}
            >
              {lawyer.lawFirm}
            </p>
          )}
          <div className="mt-1.5 flex items-center gap-1 text-sm">
            {lawyer.reviewCount > 0 ? (
              <>
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span className="font-semibold">
                  {lawyer.avgRating.toFixed(1)}
                </span>
                <span className="text-muted-foreground">
                  ({lawyer.reviewCount} {t("home.lawyerReviews")})
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">
                {t("home.lawyerNoReviews")}
              </span>
            )}
          </div>
        </div>
      </div>

      {lawyer.bio && (
        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {lawyer.bio}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {lawyer.practiceAreas.slice(0, 3).map((area) => (
          <Badge key={area.id} variant="secondary" className="font-normal">
            {practiceAreaName(area, locale)}
          </Badge>
        ))}
      </div>

      <div className="mt-auto pt-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-4 text-xs text-muted-foreground">
          {lawyer.yearsOfExperience !== null && (
            <li className="flex items-center gap-1.5">
              <BriefcaseBusiness className="size-3.5" />
              {lawyer.yearsOfExperience} {t("home.lawyerYears")}
            </li>
          )}
          {lawyer.province && (
            <li className="flex items-center gap-1.5">
              <MapPin className="size-3.5" />
              {lawyer.province}
            </li>
          )}
        </ul>
        <Link
          href={`${href}#booking`}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "relative z-10 mt-4 h-9 w-full group-hover:border-primary/40 group-hover:text-primary",
          )}
        >
          <CalendarCheck />
          {t("home.lawyerBook")}
        </Link>
      </div>
    </article>
  );
}
