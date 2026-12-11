"use client";

import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Clock,
  GraduationCap,
  Landmark,
  MapPin,
  MessageSquareText,
  Phone,
  ReceiptText,
  Scale,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { practiceAreaIcon, practiceAreaName } from "@/components/home/home-shared";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type {
  LawyerExperience,
  LawyerPublicProfile,
  LawyerPublicService,
  ConsultationChannel,
} from "@/types/lawyer";

export const CHANNEL_ICONS: Record<ConsultationChannel, LucideIcon> = {
  chat: MessageSquareText,
  call: Phone,
};

// What a service offers, in the order a client reads it: writing is always
// possible, calling only when the lawyer allows it (§3.1).
export function ServiceChannels({
  allowsCall,
  t,
}: {
  allowsCall: boolean;
  t: (key: TranslationKey) => string;
}) {
  return (
    <>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <MessageSquareText className="size-3.5" />
        {t("lawyerPage.channel.chat")}
      </span>
      {allowsCall && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Phone className="size-3.5" />
          {t("lawyerPage.channel.call")}
        </span>
      )}
    </>
  );
}

// The long left column: everything that helps decide on this lawyer,
// roughly in the order a client reads it.
export function LawyerPageDetails({
  lawyer,
  onChooseService,
}: {
  lawyer: LawyerPublicProfile;
  onChooseService: (service: LawyerPublicService) => void;
}) {
  const { t, locale } = useTranslation();
  const work = lawyer.experiences.filter((item) => item.type === "work");
  const education = lawyer.experiences.filter((item) => item.type === "education");

  const facts: { icon: LucideIcon; label: string; value: string | null }[] = [
    { icon: Landmark, label: t("lawyerPage.barAssociation"), value: lawyer.barAssociation },
    { icon: Building2, label: t("lawyerPage.lawFirm"), value: lawyer.lawFirm },
    { icon: MapPin, label: t("lawyerPage.province"), value: lawyer.province },
    {
      icon: BriefcaseBusiness,
      label: t("lawyerPage.experienceYears"),
      value:
        lawyer.yearsOfExperience === null
          ? null
          : interpolate(t("lawyerPage.yearsValue"), { n: lawyer.yearsOfExperience }),
    },
    {
      icon: CalendarDays,
      label: t("lawyerPage.memberSince"),
      value: lawyer.memberSince
        ? new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
            month: "2-digit",
            year: "numeric",
          }).format(new Date(lawyer.memberSince))
        : null,
    },
  ];

  return (
    <div className="space-y-6">
      {lawyer.bio && (
        <DetailCard icon={UserRound} title={t("lawyerPage.about")}>
          <p className="leading-relaxed whitespace-pre-line text-muted-foreground">{lawyer.bio}</p>
        </DetailCard>
      )}

      <DetailCard icon={BadgeCheck} title={t("lawyerPage.practiceInfo")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          {facts
            .filter((fact) => fact.value)
            .map((fact) => (
              <div key={fact.label} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <fact.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                  <dd className="text-sm font-medium">{fact.value}</dd>
                </div>
              </div>
            ))}
        </dl>
        <p className="mt-5 flex items-start gap-2 rounded-lg bg-primary/5 px-3 py-2.5 text-sm text-muted-foreground">
          <BadgeCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          {t("lawyerPage.verifiedNote")}
        </p>
      </DetailCard>

      <DetailCard icon={Scale} title={t("lawyerPage.practiceAreas")}>
        <div className="grid gap-3 sm:grid-cols-2">
          {lawyer.practiceAreas.map((area) => {
            const Icon = practiceAreaIcon(area.slug);
            return (
              <div
                key={area.id}
                className="flex items-center gap-3 rounded-xl border border-border px-4 py-3"
              >
                <Icon className="size-5 text-primary" />
                <span className="font-medium">{practiceAreaName(area, locale)}</span>
              </div>
            );
          })}
        </div>
      </DetailCard>

      <DetailCard icon={ReceiptText} title={t("lawyerPage.services")}>
        {lawyer.services.length === 0 ? (
          <p className="text-muted-foreground">{t("lawyerPage.servicesEmpty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {lawyer.services.map((service) => {
              return (
                <li
                  key={service.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{service.name}</p>
                    {service.description && (
                      <p className="mt-1 text-sm text-muted-foreground">{service.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <ServiceChannels allowsCall={service.allowsCall} t={t} />
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="size-3.5" />
                        {interpolate(t("lawyerPage.minutes"), { n: service.durationMinutes })}
                      </span>
                      <span>{practiceAreaName(service.practiceArea, locale)}</span>
                      {service.allowInstant && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <Zap className="size-3.5" />
                          {t("lawyerPage.instantBadge")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <span className="text-lg font-semibold text-primary">
                      {formatVnd(service.price, locale)}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => onChooseService(service)}>
                      {t("lawyerPage.chooseService")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DetailCard>

      {work.length > 0 && (
        <DetailCard icon={BriefcaseBusiness} title={t("lawyerPage.work")}>
          <Timeline items={work} />
        </DetailCard>
      )}

      {education.length > 0 && (
        <DetailCard icon={GraduationCap} title={t("lawyerPage.education")}>
          <Timeline items={education} />
        </DetailCard>
      )}
    </div>
  );
}

function DetailCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-semibold">
        <Icon className="size-5 text-primary" />
        {title}
      </h2>
      {children}
    </section>
  );
}

// Years are enough on a public profile ("2008 – nay").
function Timeline({ items }: { items: LawyerExperience[] }) {
  const { t } = useTranslation();
  const year = (value: string | null) => (value ? value.slice(0, 4) : null);
  return (
    <ol className="relative space-y-5 border-l border-border pl-6">
      {items.map((item, index) => {
        const from = year(item.fromDate);
        const to = item.toDate ? year(item.toDate) : t("lawyerPage.present");
        return (
          <li key={item.id} className="relative">
            <span
              className={cn(
                "absolute top-1.5 -left-[29px] size-2.5 rounded-full ring-4 ring-card",
                index === 0 ? "bg-primary" : "bg-muted-foreground/40",
              )}
            />
            {from && (
              <p className="text-xs font-medium text-primary">
                {from} – {to}
              </p>
            )}
            <p className="mt-0.5 font-medium">{item.title}</p>
            <p className="text-sm text-muted-foreground">{item.organization}</p>
            {item.address && (
              <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
                <MapPin className="mt-px size-3.5 shrink-0" />
                <span className="break-words">{item.address}</span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
