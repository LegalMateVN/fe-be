"use client";

import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BriefcaseBusiness,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  SectionHeading,
  nameInitials,
  practiceAreaName,
} from "@/components/home/home-shared";
import { lawyersHref } from "@/components/site/site-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import { getLawyerDirectory } from "@/services/lawyer-directory.service";
import type { LawyerDirectoryItem } from "@/types/lawyer";
import type { PracticeArea } from "@/types/practice-area";

// One "page" of the carousel: two rows of four on desktop.
const PAGE_SIZE = 8;
// Past this many pages the dots become "2 / 15".
const MAX_DOTS = 8;
const SWIPE_MIN_PX = 50;

// The pages of one filter, fetched as the visitor slides to them.
interface PageCache {
  area: string;
  totalPages: number | null;
  pages: Record<number, LawyerDirectoryItem[]>;
  failed: number[];
}

const emptyCache = (area: string): PageCache => ({
  area,
  totalPages: null,
  pages: {},
  failed: [],
});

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
  const area = selectedArea ?? "";

  // Both are tagged with the filter they belong to, so picking another
  // area starts again from page 1 without a setState inside an effect.
  const [cache, setCache] = useState<PageCache>(() => emptyCache(area));
  const [view, setView] = useState({ area, page: 1, direction: 1 });
  const current = cache.area === area ? cache : emptyCache(area);
  const page = view.area === area ? view.page : 1;
  const direction = view.area === area ? view.direction : 1;

  // Responses for a filter the visitor already left are dropped.
  const latestArea = useRef(area);
  const inFlight = useRef(new Set<string>());
  useEffect(() => {
    latestArea.current = area;
  }, [area]);

  // The page on screen, plus the next one ahead of time so sliding to it
  // is instant.
  useEffect(() => {
    const known = cache.area === area ? cache : emptyCache(area);
    const wanted = [page];
    if (known.totalPages !== null && page < known.totalPages) wanted.push(page + 1);
    for (const target of wanted) {
      const id = `${area}#${target}`;
      if (known.pages[target] || known.failed.includes(target) || inFlight.current.has(id)) {
        continue;
      }
      inFlight.current.add(id);
      getLawyerDirectory({ page: target, limit: PAGE_SIZE, practiceArea: area || undefined })
        .then(({ items, meta }) => {
          if (latestArea.current !== area) return;
          setCache((prev) => {
            const base = prev.area === area ? prev : emptyCache(area);
            return {
              ...base,
              totalPages: meta.totalPages,
              pages: { ...base.pages, [target]: items },
            };
          });
        })
        .catch(() => {
          if (latestArea.current !== area) return;
          setCache((prev) => {
            const base = prev.area === area ? prev : emptyCache(area);
            return { ...base, failed: [...base.failed, target] };
          });
        })
        .finally(() => inFlight.current.delete(id));
    }
  }, [area, page, cache]);

  const totalPages = current.totalPages ?? 1;
  const items = current.pages[page];
  const failed = current.failed.includes(page);
  const hasPages = items !== undefined && totalPages > 1;

  const goTo = (target: number) => {
    if (target < 1 || target > totalPages || target === page) return;
    setView({ area, page: target, direction: target > page ? 1 : -1 });
  };

  const retry = () =>
    setCache((prev) =>
      prev.area === area ? { ...prev, failed: prev.failed.filter((item) => item !== page) } : prev,
    );

  // The grid keeps the height of the tallest page seen, so a short last
  // page doesn't pull the section (and the arrows) up.
  const gridRef = useRef<HTMLDivElement>(null);
  const tallest = useRef({ area, height: 0 });
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    if (tallest.current.area !== area) tallest.current = { area, height: 0 };
    grid.style.minHeight = "";
    tallest.current.height = Math.max(tallest.current.height, grid.offsetHeight);
    grid.style.minHeight = `${tallest.current.height}px`;
  }, [area, items]);

  const touchStartX = useRef<number | null>(null);

  const chips: { slug: string | null; label: string }[] = [
    { slug: null, label: t("common.all") },
    ...(areas ?? []).map((item) => ({
      slug: item.slug,
      label: practiceAreaName(item, locale),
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

        {/* On wide screens the arrows get a gutter of their own beside the grid;
            from 2xl the page margin is wide enough to hold them instead. */}
        <div className={cn("relative mt-8", hasPages && "xl:px-12 2xl:px-0")}>
          {hasPages && (
            <>
              <ArrowButton
                side="left"
                label={t("home.lawyersPrev")}
                disabled={page <= 1}
                onClick={() => goTo(page - 1)}
              />
              <ArrowButton
                side="right"
                label={t("home.lawyersNext")}
                disabled={page >= totalPages}
                onClick={() => goTo(page + 1)}
              />
            </>
          )}

          <div
            ref={gridRef}
            className="overflow-hidden"
            onTouchStart={(event) => {
              touchStartX.current = event.touches[0].clientX;
            }}
            onTouchEnd={(event) => {
              if (touchStartX.current === null) return;
              const dx = event.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(dx) >= SWIPE_MIN_PX) goTo(dx < 0 ? page + 1 : page - 1);
            }}
          >
            {items === undefined && !failed && (
              <div className="grid grid-cols-1 gap-5 p-1 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-80 rounded-2xl" />
                ))}
              </div>
            )}

            {failed && (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-muted-foreground">{t("home.lawyersError")}</p>
                <Button variant="outline" onClick={retry}>
                  {t("home.retry")}
                </Button>
              </div>
            )}

            {items !== undefined && items.length === 0 && (
              <p className="py-12 text-center text-muted-foreground">
                {selectedArea ? t("home.lawyersEmpty") : t("home.lawyersEmptyAll")}
              </p>
            )}

            {items !== undefined && items.length > 0 && (
              // p-1 leaves room for the cards' hover lift inside overflow-hidden.
              // Equal rows put the gap between them at the grid's middle, where
              // the arrows sit.
              <div
                key={`${area}#${page}`}
                data-testid="home-lawyers-page"
                data-page={page}
                className={cn(
                  "grid auto-rows-fr grid-cols-1 gap-5 p-1 duration-300 animate-in fade-in sm:grid-cols-2 lg:grid-cols-4",
                  direction > 0 ? "slide-in-from-right-8" : "slide-in-from-left-8",
                )}
              >
                {items.map((lawyer) => (
                  <LawyerCard key={lawyer.slug} lawyer={lawyer} />
                ))}
              </div>
            )}
          </div>
        </div>

        {hasPages && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full xl:hidden"
              disabled={page <= 1}
              onClick={() => goTo(page - 1)}
              aria-label={t("home.lawyersPrev")}
            >
              <ChevronLeft />
            </Button>
            {totalPages <= MAX_DOTS ? (
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => goTo(target)}
                    aria-label={interpolate(t("home.lawyersPage"), {
                      page: target,
                      total: totalPages,
                    })}
                    aria-current={target === page ? "true" : undefined}
                    className={cn(
                      "h-2 rounded-full transition-all",
                      target === page
                        ? "w-6 bg-primary"
                        : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50",
                    )}
                  />
                ))}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground tabular-nums">
                {page} / {totalPages}
              </span>
            )}
            <Button
              variant="outline"
              size="icon"
              className="rounded-full xl:hidden"
              disabled={page >= totalPages}
              onClick={() => goTo(page + 1)}
              aria-label={t("home.lawyersNext")}
            >
              <ChevronRight />
            </Button>
          </div>
        )}

        {items !== undefined && items.length > 0 && (
          <div className="mt-6 text-center">
            <Link
              href={lawyersHref(selectedArea ?? undefined)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              {t("site.allLawyers")}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

// The wide-screen arrows, in the gutter beside the grid; below xl that gutter
// would squeeze the four columns, so smaller screens use the row under the
// grid, and swiping.
function ArrowButton({
  side,
  label,
  disabled,
  onClick,
}: {
  side: "left" | "right";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "absolute top-1/2 z-20 hidden size-10 -translate-y-1/2 rounded-full bg-background shadow-lg disabled:opacity-0 xl:inline-flex",
        side === "left" ? "left-0 2xl:-left-14" : "right-0 2xl:-right-14",
      )}
    >
      <Icon className="size-5" />
    </Button>
  );
}

// Also used by the profile page's "same practice area" list and the search
// page. The whole card opens the profile (the name's link is stretched
// over it); the button jumps straight to the booking panel.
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
          <div className="mt-1.5 flex flex-wrap items-center gap-x-1 text-sm">
            {lawyer.reviewCount > 0 ? (
              <>
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span className="font-semibold">
                  {lawyer.avgRating.toFixed(1)}
                </span>
                <span className="whitespace-nowrap text-muted-foreground">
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
          {lawyer.priceFrom !== null && (
            <li className="flex items-center gap-1.5">
              <Banknote className="size-3.5" />
              {interpolate(t("home.lawyerPriceFrom"), {
                amount: formatVnd(lawyer.priceFrom, locale),
              })}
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
