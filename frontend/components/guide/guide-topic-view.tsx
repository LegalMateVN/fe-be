"use client";

import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { GuideText } from "@/components/guide/guide-text";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import {
  findGuideTopic,
  GUIDE_TOPICS,
  guideAudiences,
  type GuideBase,
  guideHref,
  guideStepImage,
  guideStepKey,
  guideSummaryKey,
  guideTitleKey, LAWYER_GUIDE_INDEX_HREF
} from "@/lib/guide";
import { interpolate } from "@/lib/i18n/translations";

// The screenshots are 1280×900 (guide-capture/).
const SHOT_WIDTH = 1280;
const SHOT_HEIGHT = 900;

// One topic of the user guide: its steps, each a sentence and a screenshot
// with the place to click boxed and numbered as in the sentence; a click
// opens the screenshot full size. Previous / next walk through the topics
// of the same audience. The lawyer portal's frame only has the lawyer
// topics.
export function GuideTopicView({ base }: { base: GuideBase }) {
  // Left-aligned in the lawyer portal, like its other pages (the portal
  // pads them); centred with its own padding in the site's frame.
  const frame = base === LAWYER_GUIDE_INDEX_HREF ? "max-w-4xl" : "mx-auto max-w-4xl px-4 py-8 sm:px-6";
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const found = findGuideTopic(slug);
  const topic = found && guideAudiences(base).includes(found.audience) ? found : undefined;
  const title = topic ? t(guideTitleKey(topic)) : t("guide.title");
  useDocumentTitle(`${title} · LegalMateVN`);
  const [zoomed, setZoomed] = useState<number | null>(null);

  if (!topic) {
    return (
      <div className={frame}>
        <p className="rounded-lg border bg-card p-6 text-muted-foreground">{t("guide.notFound")}</p>
        <BackToIndex base={base} />
      </div>
    );
  }

  const siblings = GUIDE_TOPICS.filter((item) => item.audience === topic.audience);
  const index = siblings.indexOf(topic);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  const steps = Array.from({ length: topic.steps }, (_, i) => i + 1);
  const alt = (step: number) => interpolate(t("guide.imageAlt"), { n: step, title });

  return (
    <div className={frame}>
      <BackToIndex base={base} />
      <h1 className="mt-3 text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t(guideSummaryKey(topic))}</p>

      <ol className="mt-6 space-y-6">
        {steps.map((step) => (
          <li
            key={step}
            className="rounded-lg border bg-card p-4 shadow-sm sm:p-5"
            data-testid="guide-step"
          >
            <p className="flex gap-3 text-[15px] leading-relaxed text-foreground/90">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {step}
              </span>
              <span className="pt-0.5">
                <span className="sr-only">{interpolate(t("guide.stepLabel"), { n: step })}: </span>
                <GuideText text={t(guideStepKey(topic, step))} />
              </span>
            </p>
            <button
              type="button"
              onClick={() => setZoomed(step)}
              className="mt-4 block w-full cursor-zoom-in overflow-hidden rounded-md border"
              title={t("guide.zoomHint")}
              aria-label={t("guide.zoomHint")}
            >
              <Image
                src={guideStepImage(topic, step)}
                alt={alt(step)}
                width={SHOT_WIDTH}
                height={SHOT_HEIGHT}
                sizes="(min-width: 896px) 830px, 100vw"
                className="h-auto w-full"
              />
            </button>
          </li>
        ))}
      </ol>

      <nav className="mt-8 flex flex-wrap items-center justify-between gap-3">
        {previous ? (
          <Link
            href={guideHref(previous.slug, base)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ChevronLeft className="size-4" />
            {t("guide.prev")}: {t(guideTitleKey(previous))}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={guideHref(next.slug, base)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            {t("guide.next")}: {t(guideTitleKey(next))}
            <ChevronRight className="size-4" />
          </Link>
        )}
      </nav>
      <p className="mt-6 text-sm text-muted-foreground">{t("guide.stillStuck")}</p>

      <Dialog open={zoomed !== null} onOpenChange={(open) => !open && setZoomed(null)}>
        <DialogContent className="max-h-[95dvh] w-[95vw] max-w-[95vw] overflow-auto p-2 sm:max-w-[min(95vw,1320px)]">
          <DialogTitle className="sr-only">{zoomed !== null ? alt(zoomed) : ""}</DialogTitle>
          {zoomed !== null && (
            <Image
              src={guideStepImage(topic, zoomed)}
              alt={alt(zoomed)}
              width={SHOT_WIDTH}
              height={SHOT_HEIGHT}
              sizes="95vw"
              className="h-auto w-full rounded"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackToIndex({ base }: { base: GuideBase }) {
  const { t } = useTranslation();
  return (
    <Link
      href={base}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <LayoutGrid className="size-4" />
      {t("guide.backToIndex")}
    </Link>
  );
}
