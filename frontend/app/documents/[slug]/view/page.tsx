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

// Route dùng chung cho MỌI user đã đăng nhập (khác /admin/documents/[id]/view
// chỉ dành cho Admin) — mở khi vào thẳng URL (vd chia sẻ link), hoặc dùng làm
// fallback khi cần 1 trang riêng thay vì panel trong chat. Luồng bấm citation
// trong khung chat giờ mở DocumentCitationViewer ngay trong 1 Sheet trượt từ
// bên phải (xem chat-interface.tsx), không qua route này nữa.
// Nhận thêm query param article/clause/point (hoặc q, khi citation không có
// Điều/Khoản) để tự tìm & cuộn tới đúng đoạn đã trích (xem
// lib/document-viewer/citation-match.ts).
// URL dùng slug (không phải id — xem Document.slug bên BE, tránh lộ id tăng
// dần) — resolve sang id thật 1 lần lúc mount rồi mới truyền xuống
// DocumentCitationViewer như trước giờ.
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

  const hints: CitationHints = {
    article: searchParams.get("article"),
    clause: searchParams.get("clause"),
    point: searchParams.get("point"),
    q: searchParams.get("q"),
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
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        {t("adminDocuments.fetchError")}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background px-4 shadow-sm">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </Link>
        <span className="truncate text-sm font-medium text-foreground">
          {title}
        </span>
      </header>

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
