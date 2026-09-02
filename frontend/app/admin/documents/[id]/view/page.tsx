"use client";

import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { renderAsync } from "docx-preview";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as documentService from "@/services/document.service";
import { useAuthStore } from "@/store/auth-store";

// Route riêng, đặt ngoài app/admin/(protected) nên KHÔNG kế thừa layout
// sidebar/header của trang quản trị — mở ra giống hệt cảm giác "mở 1 file"
// (như PDF/TXT mở thẳng trong tab mới) thay vì "điều hướng sang trang admin
// khác". Vì vậy tự kiểm tra quyền admin ở đây thay vì dựa vào
// (protected)/layout.tsx.
export default function DocumentViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  const [title, setTitle] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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
        const [document, content] = await Promise.all([
          documentService.getDocument(id),
          documentService.getDocumentContent(id),
        ]);

        if (cancelled) return;
        setTitle(document.title);

        if (containerRef.current) {
          containerRef.current.innerHTML = "";
          await renderAsync(new Blob([content]), containerRef.current);
        }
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
    <div className="min-h-screen bg-muted/30">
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

        <div
          ref={containerRef}
          className={isLoading || error ? "hidden" : undefined}
        />
      </div>
    </div>
  );
}
