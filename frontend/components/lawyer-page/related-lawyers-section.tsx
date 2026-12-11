"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

import { SectionHeading } from "@/components/home/home-shared";
import { LawyerCard } from "@/components/home/lawyers-section";
import { lawyersHref } from "@/components/site/site-header";
import { useTranslation } from "@/hooks/use-translation";
import { getLawyerDirectory } from "@/services/lawyer-directory.service";
import type { LawyerDirectoryItem, LawyerPublicProfile } from "@/types/lawyer";

const SHOWN = 4;

// Other lawyers in the profile's main practice area, best rated first (the
// same GET /lawyers the home page uses). Hidden when there are none, and
// on errors — it's a suggestion, not part of the profile.
export function RelatedLawyersSection({ lawyer }: { lawyer: LawyerPublicProfile }) {
  const { t } = useTranslation();
  const mainArea = lawyer.practiceAreas[0]?.slug ?? null;
  const [result, setResult] = useState<{ key: string; items: LawyerDirectoryItem[] } | null>(null);
  const requestKey = `${lawyer.slug}#${mainArea}`;
  const items = result && result.key === requestKey ? result.items : [];

  useEffect(() => {
    if (!mainArea) return;
    let cancelled = false;
    getLawyerDirectory({ page: 1, limit: SHOWN + 1, practiceArea: mainArea })
      .then(({ items: found }) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          items: found.filter((item) => item.slug !== lawyer.slug).slice(0, SHOWN),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // requestKey already covers the slug and the area.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  if (items.length === 0) return null;

  return (
    <section className="border-t border-border bg-muted/40 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            align="left"
            eyebrow={t("lawyerPage.relatedEyebrow")}
            title={t("lawyerPage.relatedTitle")}
          />
          <Link
            href={lawyersHref(mainArea)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            {t("site.allLawyers")}
            <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <LawyerCard key={item.slug} lawyer={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
