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

// A separate route from /admin/documents/[id]/view (the original file
// view) — displays the text after LegalTextNormalizer, right before it's
// chunked/embedded. Always plain text regardless of whether the original
// file is PDF/DOCX/TXT, so no viewer is needed beyond a plain text block.
export default function NormalizedDocumentViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  const [title, setTitle] = useState<string | null>(null);
  const [normalizedText, setNormalizedText] = useState<string | null>(null);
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
        const [doc, content] = await Promise.all([
          documentService.getDocument(id),
          documentService.getNormalizedDocumentContent(id),
        ]);

        if (cancelled) return;
        setTitle(doc.title);
        setNormalizedText(new TextDecoder("utf-8").decode(content));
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
    <div className="min-h-dvh bg-muted/30">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background px-4 shadow-sm">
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
        <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          {t("adminDocuments.normalizedBadge")}
        </span>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            {t("adminDocuments.loading")}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5 shrink-0" />
            {error}
          </div>
        )}

        {!isLoading && !error && (
          <div className="whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-4 text-sm leading-relaxed">
            {normalizedText}
          </div>
        )}
      </div>
    </div>
  );
}
