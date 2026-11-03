"use client";

import { ArrowRight, BadgeCheck, MapPin, Scale, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  nameInitials,
  practiceAreaName,
} from "@/components/home/home-shared";
import { lawyersHref } from "@/components/site/site-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { getLawyerDirectory } from "@/services/lawyer-directory.service";
import { usePracticeAreaStore } from "@/store/practice-area-store";
import type { LawyerDirectoryItem } from "@/types/lawyer";

const SHOWN = 3;

interface Suggestions {
  key: string;
  // The area the shown lawyers belong to; null when nobody practices in
  // the tagged area (or there was none) and the best-rated lawyers of any
  // area are shown instead.
  area: string | null;
  items: LawyerDirectoryItem[];
}

// Shown under an AI answer with status "no_context" (step 9): the best-rated
// lawyers in the practice area the AI tagged the question with, falling back
// to the best-rated lawyers overall, plus a link to the full search. On an
// error only the link stays — it's a suggestion, not part of the answer.
export function LawyerSuggestions({
  practiceArea,
}: {
  practiceArea?: string | null;
}) {
  const { t, locale } = useTranslation();
  const areas = usePracticeAreaStore((state) => state.areas);
  const fetchAreas = usePracticeAreaStore((state) => state.fetchAreas);
  const requestKey = practiceArea ?? "";
  const [result, setResult] = useState<Suggestions | null>(null);
  const loaded = result?.key === requestKey ? result : null;

  useEffect(() => {
    void fetchAreas();
  }, [fetchAreas]);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<Suggestions> => {
      if (practiceArea) {
        const { items } = await getLawyerDirectory({
          page: 1,
          limit: SHOWN,
          practiceArea,
          sort: "rating",
        });
        if (items.length > 0) return { key: requestKey, area: practiceArea, items };
      }
      const { items } = await getLawyerDirectory({
        page: 1,
        limit: SHOWN,
        sort: "rating",
      });
      return { key: requestKey, area: null, items };
    };
    load()
      .then((found) => {
        if (!cancelled) setResult(found);
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, area: null, items: [] });
      });
    return () => {
      cancelled = true;
    };
    // requestKey is practiceArea itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const area = loaded?.area
    ? areas?.find((candidate) => candidate.slug === loaded.area)
    : undefined;
  const areaLabel = area ? practiceAreaName(area, locale) : null;

  return (
    <section
      data-testid="lawyer-suggestions"
      className="mt-3 rounded-2xl border border-border bg-muted/40 p-3 sm:p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Scale className="size-4 shrink-0 text-primary" />
        {areaLabel
          ? interpolate(t("aiSuggest.areaTitle"), { area: areaLabel })
          : t("aiSuggest.topTitle")}
      </h3>

      <ul className="mt-3 space-y-2">
        {loaded === null
          ? Array.from({ length: SHOWN }, (_, index) => (
              <li key={index}>
                <Skeleton className="h-16 w-full rounded-xl" />
              </li>
            ))
          : loaded.items.map((lawyer) => (
              <li key={lawyer.slug}>
                <SuggestedLawyer lawyer={lawyer} />
              </li>
            ))}
      </ul>

      <Link
        href={lawyersHref(loaded?.area ?? undefined)}
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        {areaLabel
          ? interpolate(t("aiSuggest.seeArea"), { area: areaLabel })
          : t("aiSuggest.seeAll")}
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

// The lawyers a "lawyer_info" answer names (step 9b — the AI answered a
// question about the platform's lawyers), as cards in the answer's order.
// Read fresh by slug, so ratings and presence are current even on an old
// answer; a lawyer no longer listed simply drops out, and on an error the
// answer stands alone.
export function AnswerLawyers({ slugs }: { slugs: string[] }) {
  const requestKey = slugs.join(",");
  const [result, setResult] = useState<{
    key: string;
    items: LawyerDirectoryItem[];
  } | null>(null);
  const items = result?.key === requestKey ? result.items : null;

  useEffect(() => {
    let cancelled = false;
    getLawyerDirectory({ page: 1, limit: slugs.length, slugs: requestKey })
      .then(({ items: found }) => {
        if (cancelled) return;
        const bySlug = new Map(found.map((item) => [item.slug, item]));
        setResult({
          key: requestKey,
          items: slugs.flatMap((slug) => bySlug.get(slug) ?? []),
        });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, items: [] });
      });
    return () => {
      cancelled = true;
    };
    // requestKey is the slugs themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  if (items?.length === 0) return null;

  return (
    <ul data-testid="answer-lawyers" className="mt-3 space-y-2">
      {items === null
        ? slugs.map((slug) => (
            <li key={slug}>
              <Skeleton className="h-16 w-full rounded-xl" />
            </li>
          ))
        : items.map((lawyer) => (
            <li key={lawyer.slug}>
              <SuggestedLawyer lawyer={lawyer} />
            </li>
          ))}
    </ul>
  );
}

function SuggestedLawyer({ lawyer }: { lawyer: LawyerDirectoryItem }) {
  const { t, locale } = useTranslation();

  return (
    <Link
      href={`/lawyers/${lawyer.slug}`}
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 transition-colors hover:border-primary/40"
    >
      <Avatar className="size-11 shrink-0">
        {lawyer.avatarUrl && (
          <AvatarImage src={lawyer.avatarUrl} alt={lawyer.name} />
        )}
        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
          {nameInitials(lawyer.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-semibold">
          <span className="truncate">
            {t("home.lawyerPrefix")} {lawyer.name}
          </span>
          <BadgeCheck
            className="size-3.5 shrink-0 text-primary"
            aria-label={t("home.lawyerVerified")}
          />
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {lawyer.reviewCount > 0 ? (
            <span className="flex items-center gap-1">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium text-foreground">
                {lawyer.avgRating.toFixed(1)}
              </span>
              ({lawyer.reviewCount})
            </span>
          ) : (
            <span>{t("home.lawyerNoReviews")}</span>
          )}
          {lawyer.province && (
            <span className="flex items-center gap-1">
              <MapPin className="size-3.5" />
              {lawyer.province}
            </span>
          )}
          {lawyer.priceFrom !== null && (
            <span>
              {interpolate(t("home.lawyerPriceFrom"), {
                amount: formatVnd(lawyer.priceFrom, locale),
              })}
            </span>
          )}
        </p>
        {lawyer.availabilityStatus === "available_now" && (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {t("aiSuggest.availableNow")}
          </p>
        )}
      </div>
    </Link>
  );
}
