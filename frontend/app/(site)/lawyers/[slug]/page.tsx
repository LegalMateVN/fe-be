"use client";

import { isAxiosError } from "axios";
import { UserRoundSearch } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { LawyerPageBody } from "@/components/lawyer-page/lawyer-page-body";
import { lawyersHref } from "@/components/site/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { parseBookingPrefill } from "@/lib/booking-prefill";
import { getLawyerProfile } from "@/services/lawyer-directory.service";
import type { LawyerPublicProfile } from "@/types/lawyer";

type LoadResult =
  | { key: string; status: "notFound" | "error" }
  | { key: string; status: "ready"; lawyer: LawyerPublicProfile };

// Public lawyer profile (see LawyerPageBody). A link from the AI assistant's
// booking card carries the choices it made (lib/booking-prefill.ts).
export default function LawyerProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const prefill = parseBookingPrefill(new URLSearchParams(searchParams.toString()));
  const { t } = useTranslation();
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${slug}#${reloadKey}`;
  const [result, setResult] = useState<LoadResult | null>(null);
  const state = result && result.key === requestKey ? result : { status: "loading" as const };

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
          <Link href={lawyersHref()} className={buttonVariants()}>
            {t("site.allLawyers")}
          </Link>
        </div>
      </div>
    );
  }

  // Keyed so a different pre-filled link remounts the panel with its own
  // choices instead of keeping the previous ones.
  return (
    <LawyerPageBody
      key={searchParams.toString()}
      lawyer={state.lawyer}
      prefill={prefill}
    />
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
