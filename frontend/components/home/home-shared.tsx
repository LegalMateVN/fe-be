import {
  Building2,
  Gavel,
  HardHat,
  HeartHandshake,
  Landmark,
  LandPlot,
  Lightbulb,
  ReceiptText,
  Scale,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { vi, type TranslationKey } from "@/lib/i18n/translations";
import type { Locale } from "@/store/locale-store";
import type { PracticeArea, PracticeAreaSummary } from "@/types/practice-area";

// Icons for the seeded practice areas (CreatePracticeAreasTable migration);
// areas an admin adds later fall back to the scales.
const AREA_ICONS: Record<string, LucideIcon> = {
  "dan-su": Scale,
  "hinh-su": Gavel,
  "hon-nhan-gia-dinh": HeartHandshake,
  "dat-dai": LandPlot,
  "lao-dong": HardHat,
  "doanh-nghiep": Building2,
  "thua-ke": ScrollText,
  "hanh-chinh": Landmark,
  "so-huu-tri-tue": Lightbulb,
  thue: ReceiptText,
};

export function practiceAreaIcon(slug: string): LucideIcon {
  return AREA_ICONS[slug] ?? Scale;
}

export function practiceAreaName(
  area: PracticeAreaSummary,
  locale: Locale,
): string {
  return locale === "en" ? area.nameEn : area.name;
}

// The admin-written description is Vietnamese only, so it's used for "vi"
// and the built-in blurb (keyed by slug) for "en" or when it's empty.
export function practiceAreaBlurb(
  area: PracticeArea,
  locale: Locale,
  t: (key: TranslationKey) => string,
): string | null {
  if (locale === "vi" && area.description) return area.description;
  const key = `practiceArea.desc.${area.slug}`;
  return key in vi ? t(key as TranslationKey) : area.description;
}

// "Nguyễn Minh Tuấn" -> "NT".
export function nameInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  className,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      <p className="text-sm font-semibold tracking-wide text-primary uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-base text-pretty text-muted-foreground sm:text-lg">
          {subtitle}
        </p>
      )}
    </div>
  );
}
