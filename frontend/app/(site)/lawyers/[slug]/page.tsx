"use client";

import { isAxiosError } from "axios";
import { UserRoundSearch } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  LawyerBookingPanel,
  servicesForMode,
  type BookingMode,
} from "@/components/lawyer-page/lawyer-booking-panel";
import { LawyerPageDetails } from "@/components/lawyer-page/lawyer-page-details";
import { LawyerPageHero, scrollToSection } from "@/components/lawyer-page/lawyer-page-hero";
import { LawyerReviewsSection } from "@/components/lawyer-page/lawyer-reviews-section";
import { RelatedLawyersSection } from "@/components/lawyer-page/related-lawyers-section";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { getLawyerProfile } from "@/services/lawyer-directory.service";
import type { LawyerPublicProfile, LawyerPublicService } from "@/types/lawyer";

type LoadResult =
  | { key: string; status: "notFound" | "error" }
  | { key: string; status: "ready"; lawyer: LawyerPublicProfile };

// Public lawyer profile, laid out like a hospital's doctor page: profile
// on the left, a sticky booking panel on the right that scrolls on its
// own when taller than the screen, reviews and similar lawyers below.
export default function LawyerProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${slug}#${reloadKey}`;
  const [result, setResult] = useState<LoadResult | null>(null);
  const state = result && result.key === requestKey ? result : { status: "loading" as const };

  const [mode, setMode] = useState<BookingMode>("scheduled");
  const [serviceId, setServiceId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getLawyerProfile(slug)
      .then((lawyer) => {
        if (!cancelled) setResult({ key: requestKey, status: "ready", lawyer });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const notFound = isAxiosError(err) && err.response?.status === 404;
        setResult({ key: requestKey, status: notFound ? "notFound" : "error" });
      });
    return () => {
      cancelled = true;
    };
    // requestKey already covers the slug and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  // The cards' "Đặt lịch tư vấn" link to #booking, which only exists once
  // the profile has loaded, so the browser's own jump can't find it.
  const isReady = state.status === "ready";
  useEffect(() => {
    if (isReady && window.location.hash === "#booking") scrollToSection("booking");
  }, [isReady]);

  if (state.status === "loading") return <ProfileSkeleton />;

  if (state.status !== "ready") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <UserRoundSearch className="size-12 text-muted-foreground/60" />
        <h1 className="text-xl font-semibold">
          {state.status === "notFound" ? t("lawyerPage.notFoundTitle") : t("lawyerPage.loadError")}
        </h1>
        {state.status === "notFound" && (
          <p className="text-muted-foreground">{t("lawyerPage.notFoundBody")}</p>
        )}
        <div className="flex gap-3">
          {state.status === "error" && (
            <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
              {t("home.retry")}
            </Button>
          )}
          <Link href="/#lawyers" className={buttonVariants()}>
            {t("site.allLawyers")}
          </Link>
        </div>
      </div>
    );
  }

  const { lawyer } = state;

  const chooseService = (service: LawyerPublicService) => {
    setMode(service.allowScheduled ? "scheduled" : "instant");
    setServiceId(service.id);
    scrollToSection("booking");
  };

  // Keep the chosen service when it also fits the new mode; otherwise the
  // panel falls back to that mode's first service.
  const changeMode = (next: BookingMode) => {
    setMode(next);
    if (!servicesForMode(lawyer.services, next).some((item) => item.id === serviceId)) {
      setServiceId(null);
    }
  };

  return (
    <>
      <LawyerPageHero lawyer={lawyer} />

      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <LawyerPageDetails lawyer={lawyer} onChooseService={chooseService} />

        {/* Sticky under the 4rem site header. When the panel is taller than
            the screen it scrolls by itself (overscroll-contain keeps the
            wheel from moving the page), like the sample page's form. */}
        <aside
          id="booking"
          className="scroll-mt-20 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-2xl lg:[scrollbar-width:thin]"
        >
          <LawyerBookingPanel
            lawyer={lawyer}
            mode={mode}
            serviceId={serviceId}
            onModeChange={changeMode}
            onServiceChange={setServiceId}
          />
        </aside>
      </div>

      <LawyerReviewsSection lawyer={lawyer} />
      <RelatedLawyersSection lawyer={lawyer} />
    </>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex gap-6">
        <Skeleton className="size-28 shrink-0 rounded-2xl sm:size-36" />
        <div className="flex-1 space-y-3 pt-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
    </div>
  );
}
