"use client";

import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as documentService from "@/services/document.service";
import { useAuthStore } from "@/store/auth-store";

// A separate route, placed outside app/admin/(protected) so it does NOT
// inherit the admin area's sidebar/header layout — it opens with the
// exact feel of "opening a file" (like a PDF/TXT opening directly in a
// new tab) rather than "navigating to another admin page". Because of
// that, it checks admin permission itself here instead of relying on
// (protected)/layout.tsx.
//
// Only DOCX ever reaches this route (PDF/TXT are opened directly by the
// list page via a presigned URL since the browser can render them
// itself — see handleView() on the list page). Views the original file,
// not a processed version — so it does NOT use docx-preview (a library
// that re-renders it as HTML) like the user's citation-source viewing
// page does (app/documents/[slug]/view), since that approach only exists
// to serve scrolling to the exact cited passage. Here, the Google Docs
// Viewer is embedded to view the original file's exact formatting — note
// this viewer needs a URL reachable from the public Internet, so it only
// works when MinIO has a real public domain (it won't load on
// localhost).
export default function DocumentViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  const [title, setTitle] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useDocumentTitle(title ? `${title} · LegalMateVN Admin` : undefined);

  const isAuthorized = hasHydrated && user?.role === "admin";

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user || user.role !== "admin") {
      router.replace("/admin/login");
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (!isAuthorized) return;

    const id = Number(params.id);
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [doc, { url }] = await Promise.all([
          documentService.getDocument(id),
          documentService.getViewUrl(id),
        ]);

        if (cancelled) return;
        setTitle(doc.title);
        setViewerUrl(
          `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`,
        );
      } catch (err: unknown) {
        if (!cancelled) {
          setError(getApiErrorMessage(err) || t("adminDocuments.openError"));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthorized, params.id]);

  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4 shadow-sm">
        <Link
          href="/admin/documents"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("adminDocuments.backToList")}
        </Link>
        <span className="truncate text-sm font-medium text-foreground">
          {title}
        </span>
      </header>

      <div className="flex flex-1 flex-col">
        {isLoading && (
          <div className="flex flex-1 items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            {t("adminDocuments.loading")}
          </div>
        )}

        {error && (
          <div className="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5 shrink-0" />
            {error}
          </div>
        )}

        {!isLoading && !error && viewerUrl && (
          <iframe
            src={viewerUrl}
            title={title ?? undefined}
            className="flex-1 border-0"
          />
        )}
      </div>
    </div>
  );
}
