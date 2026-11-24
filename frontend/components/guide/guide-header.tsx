"use client";

import { ArrowLeft, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useTranslation } from "@/hooks/use-translation";

// The top of the guide pages (/guide and /guide/[slug]), like the legal
// pages': the brand and a way back to wherever the guide was opened from
// (an account menu, the header's "Hướng dẫn", the footer).
export function GuideHeader() {
  const { t } = useTranslation();
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2.5 px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="rounded-lg bg-primary p-1.5">
            <Scale className="size-5 text-primary-foreground" />
          </span>
          <span className="text-lg font-bold">LegalMateVN</span>
        </Link>
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </button>
      </div>
    </header>
  );
}
