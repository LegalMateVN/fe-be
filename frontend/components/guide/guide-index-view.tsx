"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import {
  GUIDE_TOPICS,
  type GuideAudience,
  guideAudiences,
  type GuideBase,
  guideHref,
  guideSummaryKey,
  guideTitleKey, LAWYER_GUIDE_INDEX_HREF
} from "@/lib/guide";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";

const SECTIONS: { audience: GuideAudience; title: TranslationKey }[] = [
  { audience: "client", title: "guide.forClients" },
  { audience: "lawyer", title: "guide.forLawyers" },
];

// "Hướng dẫn sử dụng": an item of its own, next to "Điều khoản & chính
// sách", rather than slides shown on first launch. Every topic is a page of
// numbered steps with screenshots. In the site's frame (/guide) or the
// lawyer portal's (/lawyer/guide, the lawyer topics only).
export function GuideIndexView({ base }: { base: GuideBase }) {
  // Left-aligned in the lawyer portal, like its other pages (the portal
  // pads them); centred with its own padding in the site's frame.
  const frame = base === LAWYER_GUIDE_INDEX_HREF ? "max-w-4xl" : "mx-auto max-w-4xl px-4 py-8 sm:px-6";
  const { t } = useTranslation();
  useDocumentTitle(`${t("guide.title")} · LegalMateVN`);

  return (
    <div className={frame}>
      <h1 className="text-2xl font-bold">{t("guide.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("guide.subtitle")}</p>

      {SECTIONS.filter((section) => guideAudiences(base).includes(section.audience)).map((section) => (
        <section key={section.audience} className="mt-8" data-testid={`guide-${section.audience}`}>
          <h2 className="mb-3 text-lg font-semibold">{t(section.title)}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {GUIDE_TOPICS.filter((topic) => topic.audience === section.audience).map((topic) => {
              const Icon = topic.icon;
              return (
                <li key={topic.slug}>
                  <Link
                    href={guideHref(topic.slug, base)}
                    className="flex h-full items-start gap-3 rounded-lg border bg-card p-4 shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <span className="rounded-lg bg-primary/10 p-2 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{t(guideTitleKey(topic))}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {t(guideSummaryKey(topic))}
                      </span>
                      <span className="mt-1.5 block text-xs text-muted-foreground">
                        {interpolate(t("guide.stepsCount"), { count: topic.steps })}
                      </span>
                    </span>
                    <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
