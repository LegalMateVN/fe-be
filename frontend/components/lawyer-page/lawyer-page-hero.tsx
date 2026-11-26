"use client";

import {
  BadgeCheck,
  BriefcaseBusiness,
  CalendarCheck,
  ChevronRight,
  Landmark,
  MapPin,
  MessageSquareQuote,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { nameInitials, practiceAreaName } from "@/components/home/home-shared";
import { AvailabilityPill } from "@/components/lawyer-page/availability-pill";
import { StarRating } from "@/components/lawyer-page/star-rating";
import { lawyersHref } from "@/components/site/site-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarZoom } from "@/components/ui/avatar-zoom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import type { LawyerPublicProfile } from "@/types/lawyer";

export function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// The preview (/lawyer/preview) has no site around it, so no breadcrumb.
export function LawyerPageHero({
  lawyer,
  showBreadcrumb = true,
}: {
  lawyer: LawyerPublicProfile;
  showBreadcrumb?: boolean;
}) {
  const { t, locale } = useTranslation();
  const fullName = `${t("home.lawyerPrefix")} ${lawyer.name}`;

  return (
    <section className="border-b border-border bg-muted/40">
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-8 sm:px-6 sm:pb-10">
        {showBreadcrumb && (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              {t("lawyerPage.breadcrumbHome")}
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href={lawyersHref()} className="hover:text-foreground">
              {t("lawyerPage.breadcrumbLawyers")}
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="truncate text-foreground">{fullName}</span>
          </nav>
        )}

        <div
          className={cn(
            "flex flex-col gap-6 sm:flex-row sm:items-start",
            showBreadcrumb ? "mt-6" : "mt-3",
          )}
        >
          <AvatarZoom src={lawyer.avatarUrl} name={lawyer.name} className="self-start rounded-2xl">
            <Avatar className="size-28 shrink-0 rounded-2xl ring-4 ring-background sm:size-36 [&_*]:rounded-2xl">
              {lawyer.avatarUrl && <AvatarImage src={lawyer.avatarUrl} alt={lawyer.name} />}
              <AvatarFallback className="bg-primary/10 text-3xl font-semibold text-primary sm:text-4xl">
                {nameInitials(lawyer.name)}
              </AvatarFallback>
            </Avatar>
          </AvatarZoom>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <AvailabilityPill status={lawyer.availabilityStatus} />
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <ShieldCheck className="size-4" />
                {t("home.lawyerVerified")}
              </span>
            </div>
            <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold tracking-tight text-balance sm:text-3xl">
              {fullName}
              <BadgeCheck className="size-6 shrink-0 text-primary" aria-label={t("home.lawyerVerified")} />
            </h1>
            {lawyer.lawFirm && <p className="mt-1 text-muted-foreground">{lawyer.lawFirm}</p>}

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {lawyer.reviewCount > 0 ? (
                <button
                  type="button"
                  onClick={() => scrollToSection("reviews")}
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <StarRating value={lawyer.avgRating} className="text-base" />
                  <span className="font-semibold">{lawyer.avgRating.toFixed(1)}</span>
                  <span className="text-muted-foreground">
                    ({lawyer.reviewCount} {t("home.lawyerReviews")})
                  </span>
                </button>
              ) : (
                <span className="text-muted-foreground">{t("home.lawyerNoReviews")}</span>
              )}
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <MessageSquareQuote className="size-4" />
                <span className="font-semibold text-foreground">{lawyer.completedCount}</span>
                {t("lawyerPage.completedSessions")}
              </span>
              {lawyer.yearsOfExperience !== null && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <BriefcaseBusiness className="size-4" />
                  <span className="font-semibold text-foreground">{lawyer.yearsOfExperience}</span>
                  {t("home.lawyerYears")}
                </span>
              )}
              {lawyer.province && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="size-4" />
                  {lawyer.province}
                </span>
              )}
              {lawyer.barAssociation && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Landmark className="size-4" />
                  {lawyer.barAssociation}
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {lawyer.practiceAreas.map((area) => (
                <Badge key={area.id} variant="secondary" className="font-normal">
                  {practiceAreaName(area, locale)}
                </Badge>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => scrollToSection("booking")}>
                <CalendarCheck />
                {t("home.lawyerBook")}
              </Button>
              <Button size="lg" variant="outline" onClick={() => scrollToSection("reviews")}>
                <MessageSquareQuote />
                {t("lawyerPage.seeReviews")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
