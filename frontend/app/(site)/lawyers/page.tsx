"use client";

import { Search, X, Zap } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { practiceAreaName } from "@/components/home/home-shared";
import { LawyerCard } from "@/components/home/lawyers-section";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { followsInPageLink } from "@/lib/in-page-link";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import { getLawyerDirectory, getLawyerProvinces } from "@/services/lawyer-directory.service";
import type { Locale } from "@/store/locale-store";
import { usePracticeAreaStore } from "@/store/practice-area-store";
import type {
  LawyerDirectoryItem,
  LawyerDirectoryQuery,
  LawyerDirectorySort,
  LawyerProvince,
} from "@/types/lawyer";
import type { PageMeta } from "@/types/pagination";

const PAGE_SIZE = 12;

// Price presets, "min-max" in VND with an open end. A lawyer matches when
// one of their services is in the range.
const PRICE_RANGES = ["0-300000", "300000-500000", "500000-1000000", "1000000-"] as const;
const RATINGS = ["4.5", "4", "3"] as const;
const SORTS: { value: LawyerDirectorySort; label: TranslationKey }[] = [
  { value: "rating", label: "lawyerSearch.sortRating" },
  { value: "reviews", label: "lawyerSearch.sortReviews" },
  { value: "experience", label: "lawyerSearch.sortExperience" },
  { value: "price_asc", label: "lawyerSearch.sortPriceAsc" },
  { value: "price_desc", label: "lawyerSearch.sortPriceDesc" },
];

type LoadResult =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; items: LawyerDirectoryItem[]; meta: PageMeta };

export default function LawyerSearchPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense fallback={null}>
      <LawyerSearch />
    </Suspense>
  );
}

// Every filter lives in the URL (?q=&area=&province=&price=&rating=&now=
// &sort=&page=), so results can be shared and the header's "Lĩnh vực" menu links
// straight to an area.
function LawyerSearch() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("lawyerSearch.title")} · LegalMateVN`);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const areas = usePracticeAreaStore((state) => state.areas);
  const fetchAreas = usePracticeAreaStore((state) => state.fetchAreas);
  const [provinces, setProvinces] = useState<LawyerProvince[]>([]);

  const area = searchParams.get("area") ?? "all";
  const province = searchParams.get("province") ?? "all";
  const price = searchParams.get("price") ?? "all";
  const rating = searchParams.get("rating") ?? "all";
  const availableNow = searchParams.get("now") === "1";
  const sort = (searchParams.get("sort") as LawyerDirectorySort | null) ?? "rating";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const urlQuery = searchParams.get("q") ?? "";

  // The box updates the URL once typing pauses.
  const [searchInput, setSearchInput] = useState(urlQuery);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);

  const setParams = (changes: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [name, value] of Object.entries(changes)) {
      if (value === null || value === "" || value === "all") next.delete(name);
      else next.set(name, value);
    }
    if (resetPage) next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  // Set once a link to another page is followed (a lawyer's card, the
  // header). That page only takes over once it has loaded, and meanwhile a
  // search still waiting out the debounce would router.replace back to
  // this list and cancel the navigation: typing a name and clicking the
  // card within 350 ms sent the client back to the results.
  const leaving = useRef(false);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!followsInPageLink(event)) return;
      const anchor = (event.target as Element).closest("a[href]");
      const href = anchor?.getAttribute("href") ?? "";
      if (new URL(href, window.location.origin).pathname !== pathname) {
        leaving.current = true;
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname]);

  useEffect(() => {
    if (leaving.current || debouncedSearch === urlQuery) return;
    setParams({ q: debouncedSearch });
    // Only reacts to the debounced text; setParams reads the latest URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    fetchAreas();
    getLawyerProvinces()
      .then(setProvinces)
      .catch(() => {});
  }, [fetchAreas]);

  const query: LawyerDirectoryQuery = {
    page,
    limit: PAGE_SIZE,
    search: urlQuery || undefined,
    practiceArea: area === "all" ? undefined : area,
    province: province === "all" ? undefined : province,
    sort,
    ...priceRange(price),
    minRating: rating === "all" ? undefined : Number(rating),
    availableNow: availableNow || undefined,
  };
  const requestKey = JSON.stringify(query);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const resultKey = `${requestKey}#${reloadKey}`;
  const state = result && result.key === resultKey ? result : { status: "loading" as const };

  useEffect(() => {
    let cancelled = false;
    getLawyerDirectory(query)
      .then(({ items, meta }) => {
        if (!cancelled) setResult({ key: resultKey, status: "ready", items, meta });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: resultKey, status: "error" });
      });
    return () => {
      cancelled = true;
    };
    // resultKey covers every field of the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  const hasFilters =
    urlQuery !== "" ||
    area !== "all" ||
    province !== "all" ||
    price !== "all" ||
    rating !== "all" ||
    availableNow;

  const clearFilters = () => {
    setSearchInput("");
    setParams({ q: null, area: null, province: null, price: null, rating: null, now: null });
  };

  return (
    <div className="bg-muted/40">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight">{t("lawyerSearch.title")}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("lawyerSearch.subtitle")}</p>

        <div className="mt-6 rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("lawyerSearch.searchPlaceholder")}
              aria-label={t("lawyerSearch.searchPlaceholder")}
              maxLength={100}
              className="h-10 pl-9"
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <FilterSelect
              label={t("lawyerSearch.area")}
              value={area}
              onValueChange={(value) => setParams({ area: value })}
              className="w-full sm:w-44"
              options={[
                { value: "all", label: t("common.all") },
                ...(areas ?? []).map((item) => ({
                  value: item.slug,
                  label: practiceAreaName(item, locale),
                })),
              ]}
            />
            <FilterSelect
              label={t("lawyerSearch.province")}
              value={province}
              onValueChange={(value) => setParams({ province: value })}
              className="w-full sm:w-44"
              options={[
                { value: "all", label: t("common.all") },
                ...provinces.map((item) => ({
                  value: item.province,
                  label: `${item.province} (${item.count})`,
                })),
              ]}
            />
            <FilterSelect
              label={t("lawyerSearch.price")}
              value={price}
              onValueChange={(value) => setParams({ price: value })}
              className="w-full sm:w-44"
              options={[
                { value: "all", label: t("common.all") },
                ...PRICE_RANGES.map((value) => ({
                  value,
                  label: priceRangeLabel(value, locale, t),
                })),
              ]}
            />
            <FilterSelect
              label={t("lawyerSearch.rating")}
              value={rating}
              onValueChange={(value) => setParams({ rating: value })}
              className="w-full sm:w-36"
              options={[
                { value: "all", label: t("common.all") },
                ...RATINGS.map((value) => ({
                  value,
                  label: interpolate(t("lawyerSearch.ratingAtLeast"), { n: value }),
                })),
              ]}
            />
            <button
              type="button"
              aria-pressed={availableNow}
              onClick={() => setParams({ now: availableNow ? null : "1" })}
              className={cn(
                "col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors sm:col-span-1",
                availableNow
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-input text-muted-foreground hover:border-emerald-500/50 hover:text-foreground",
              )}
            >
              <Zap className="size-4" />
              {t("lawyerSearch.availableNow")}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {state.status === "ready" &&
              interpolate(t("lawyerSearch.resultCount"), { count: state.meta.total })}
          </p>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="size-4" />
                {t("lawyerSearch.clearFilters")}
              </Button>
            )}
            <FilterSelect
              label={t("lawyerSearch.sort")}
              value={sort}
              onValueChange={(value) => setParams({ sort: value === "rating" ? null : value })}
              className="w-52"
              options={SORTS.map((item) => ({ value: item.value, label: t(item.label) }))}
            />
          </div>
        </div>

        <div className="mt-4">
          {state.status === "loading" && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-80 rounded-2xl" />
              ))}
            </div>
          )}

          {state.status === "error" && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-muted-foreground">{t("lawyerSearch.error")}</p>
              <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                {t("home.retry")}
              </Button>
            </div>
          )}

          {state.status === "ready" && state.items.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card py-16 text-center">
              <p className="text-muted-foreground">{t("lawyerSearch.empty")}</p>
              {hasFilters && (
                <Button variant="outline" onClick={clearFilters}>
                  {t("lawyerSearch.clearFilters")}
                </Button>
              )}
            </div>
          )}

          {state.status === "ready" && state.items.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {state.items.map((lawyer) => (
                  <LawyerCard key={lawyer.slug} lawyer={lawyer} />
                ))}
              </div>
              {state.meta.totalPages > 1 && (
                <Pagination
                  className="mt-6"
                  page={state.meta.page}
                  totalPages={state.meta.totalPages}
                  total={state.meta.total}
                  limit={state.meta.limit}
                  onPageChange={(next) => {
                    setParams({ page: next === 1 ? null : String(next) }, false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function priceRange(value: string): Pick<LawyerDirectoryQuery, "minPrice" | "maxPrice"> {
  if (!PRICE_RANGES.includes(value as (typeof PRICE_RANGES)[number])) return {};
  const [min, max] = value.split("-");
  return {
    minPrice: Number(min) || undefined,
    maxPrice: max ? Number(max) : undefined,
  };
}

function priceRangeLabel(
  value: string,
  locale: Locale,
  t: (key: TranslationKey) => string,
): string {
  const [min, max] = value.split("-").map((part) => (part ? formatVnd(Number(part), locale) : ""));
  if (value.startsWith("0-")) return interpolate(t("lawyerSearch.priceUnder"), { amount: max });
  if (!max) return interpolate(t("lawyerSearch.priceOver"), { amount: min });
  return interpolate(t("lawyerSearch.priceBetween"), { min, max });
}
