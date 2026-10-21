"use client";

import { AlertCircle, Eye, Info, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { LawyerPageBody } from "@/components/lawyer-page/lawyer-page-body";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useLawyerGuard } from "@/hooks/use-lawyer-guard";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { getMyPreview, getMyPreviewAvailability } from "@/services/lawyer.service";
import type { LawyerPreview } from "@/types/lawyer";

export default function LawyerPreviewPage() {
  return (
    <Suspense fallback={null}>
      <PreviewScreen />
    </Suspense>
  );
}

// Only portal pages: ?from comes from the URL.
function exitHref(from: string | null): string {
  return from && /^\/lawyer\/[\w-]+$/.test(from) ? from : "/lawyer/profile";
}

// The lawyer's public page exactly as clients get it, like a social
// network's "view as", outside the portal's sidebar with a bar to leave.
// The lawyer never opens the real public page: that's the clients' site.
// Works before approval, and booking is shown but can't be sent.
function PreviewScreen() {
  const user = useLawyerGuard();
  const { t } = useTranslation();
  useDocumentTitle(`${t("lawyerNav.preview")} · LegalMateVN`);
  const searchParams = useSearchParams();
  const backHref = exitHref(searchParams.get("from"));

  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<
    { key: number; lawyer: LawyerPreview } | { key: number; error: string } | null
  >(null);
  const state = result?.key === reloadKey ? result : null;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyPreview()
      .then((lawyer) => {
        if (!cancelled) setResult({ key: reloadKey, lawyer });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setResult({ key: reloadKey, error: getApiErrorMessage(err) || t("lawyerPreview.loadError") });
        }
      });
    return () => {
      cancelled = true;
    };
    // t only changes with the locale; reloading then isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey]);

  if (!user) return null;

  const lawyer = state && "lawyer" in state ? state.lawyer : null;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="sticky top-0 z-40 bg-neutral-900 text-white shadow-md dark:bg-neutral-800">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
          <p className="flex min-w-0 basis-full items-center gap-2 text-sm font-medium sm:flex-1 sm:basis-auto">
            <Eye className="size-4 shrink-0" />
            <span>{t("lawyerPreview.banner")}</span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href={backHref}
              className={cn(
                buttonVariants({ size: "sm" }),
                "bg-white text-neutral-900 hover:bg-white/90",
              )}
            >
              <X className="size-4" />
              {t("lawyerPreview.exit")}
            </Link>
          </div>
        </div>
      </div>

      {lawyer && !lawyer.isListed && (
        <p className="flex items-start justify-center gap-2 bg-amber-500/10 px-4 py-2.5 text-center text-sm text-amber-700 dark:text-amber-300">
          <Info className="mt-0.5 size-4 shrink-0" />
          {t("lawyerPreview.notListed")}
        </p>
      )}

      {!state && (
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-primary" />
          {t("lawyerPreview.loading")}
        </div>
      )}

      {state && "error" in state && (
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
          <p className="flex items-center gap-2 text-destructive">
            <AlertCircle className="size-5" />
            {state.error}
          </p>
          <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
            {t("home.retry")}
          </Button>
        </div>
      )}

      {lawyer && (
        <LawyerPageBody
          lawyer={lawyer}
          preview
          loadAvailability={() => getMyPreviewAvailability()}
        />
      )}
    </div>
  );
}
