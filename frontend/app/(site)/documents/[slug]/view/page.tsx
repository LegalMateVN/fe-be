"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { DocumentCitationViewer } from "@/components/document-citation-viewer";
import { useTranslation } from "@/hooks/use-translation";
import type { CitationHints } from "@/lib/document-viewer/citation-match";
import * as documentService from "@/services/document.service";
import { useAuthStore } from "@/store/auth-store";

// A route shared by EVERY logged-in user (unlike /admin/documents/[id]/view
// which is Admin-only) — opened when navigating directly to the URL (e.g. a
// shared link), or used as a fallback when a dedicated page is needed
// instead of the panel inside chat. Clicking a citation inside the chat
// panel now opens DocumentCitationViewer directly in a Sheet sliding in
// from the right (see chat-interface.tsx), no longer going through this
// route.
// Accepts extra query params article/clause/point (or q, when the citation
// has no Article/Clause) to find & scroll to the exact cited passage on its
// own (see lib/document-viewer/citation-match.ts).
// The URL uses a slug (not an id — see Document.slug on the BE, to avoid
// exposing an incrementing id) — resolved to the real id once on mount,
// then passed down to DocumentCitationViewer as before.
export default function DocumentViewPage() {
  return (
    <Suspense fallback={null}>
      <DocumentViewContent />
    </Suspense>
  );
}

function DocumentViewContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const [title, setTitle] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [notFound, setNotFound] = useState(false);

  const isAuthorized = hasHydrated && Boolean(user);

  const pageParam = searchParams.get("page");
  const hints: CitationHints = {
    article: searchParams.get("article"),
    clause: searchParams.get("clause"),
    point: searchParams.get("point"),
    q: searchParams.get("q"),
    page: pageParam ? Number(pageParam) : null,
  };

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.replace("/login");
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (!isAuthorized) return;
    let cancelled = false;

    documentService
      .getDocumentBySlug(params.slug)
      .then((document) => {
        if (!cancelled) setDocumentId(document.id);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthorized, params.slug]);

  if (!isAuthorized) {
    return null;
  }

  if (notFound) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        {t("adminDocuments.fetchError")}
      </div>
    );
  }

  return (
    <div className="bg-muted/30">
      {/* Sticks right under the site header (h-16). */}
      <div className="sticky top-16 z-30 flex h-14 items-center gap-3 border-b bg-background px-4 shadow-sm">
        <Link
          href="/assistant"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </Link>
        <span className="truncate text-sm font-medium text-foreground">
          {title}
        </span>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-8">
        {documentId !== null && (
          <DocumentCitationViewer
            documentId={documentId}
            hints={hints}
            onTitleChange={setTitle}
          />
        )}
      </div>
    </div>
  );
}
