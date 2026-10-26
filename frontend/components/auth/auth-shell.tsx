"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarClock,
  FileText,
  Scale,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { HeaderMenu } from "@/components/header-menu";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";
import type { Role } from "@/lib/portal";

type PortalLook = {
  icon: LucideIcon;
  image: string;
  badge?: TranslationKey;
  pitchTitle: TranslationKey;
  pitch: { icon: LucideIcon; title: TranslationKey; body: TranslationKey }[];
  // Clients and lawyers can step back to the public site from their
  // sign-in page; the admin sign-in page leads nowhere else.
  linksHome: boolean;
};

const LOOKS: Record<Role, PortalLook> = {
  user: {
    icon: Scale,
    image: "/images/hero-consultation.jpg",
    pitchTitle: "userAuth.pitchTitle",
    pitch: [
      { icon: Bot, title: "userAuth.pitchAssistantTitle", body: "userAuth.pitchAssistantBody" },
      { icon: BadgeCheck, title: "userAuth.pitchLawyersTitle", body: "userAuth.pitchLawyersBody" },
      { icon: CalendarCheck, title: "userAuth.pitchBookingTitle", body: "userAuth.pitchBookingBody" },
    ],
    linksHome: true,
  },
  lawyer: {
    icon: BriefcaseBusiness,
    image: "/images/hero-office.jpg",
    badge: "lawyerAuth.badge",
    pitchTitle: "lawyerAuth.pitchTitle",
    pitch: [
      { icon: UsersRound, title: "lawyerAuth.pitchClientsTitle", body: "lawyerAuth.pitchClientsBody" },
      { icon: CalendarClock, title: "lawyerAuth.pitchScheduleTitle", body: "lawyerAuth.pitchScheduleBody" },
      { icon: ShieldCheck, title: "lawyerAuth.pitchPaymentTitle", body: "lawyerAuth.pitchPaymentBody" },
    ],
    linksHome: true,
  },
  admin: {
    icon: ShieldCheck,
    image: "/images/hero-justice.jpg",
    badge: "adminAuth.badge",
    pitchTitle: "adminAuth.pitchTitle",
    pitch: [
      { icon: BadgeCheck, title: "adminAuth.pitchLawyersTitle", body: "adminAuth.pitchLawyersBody" },
      { icon: FileText, title: "adminAuth.pitchCorpusTitle", body: "adminAuth.pitchCorpusBody" },
      { icon: UsersRound, title: "adminAuth.pitchUsersTitle", body: "adminAuth.pitchUsersBody" },
    ],
    linksHome: false,
  },
};

// The frame of every sign-in/sign-up page (/login, /register, the password
// pages, /lawyer/login, /lawyer/register, /admin/login): one layout for all
// roles — what the area offers beside the form on wide screens — and no
// site header or footer, which belong to the signed-in interfaces.
export function AuthShell({
  portal,
  title,
  subtitle,
  children,
}: {
  portal: Role;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const look = LOOKS[portal];
  const Icon = look.icon;

  const brand = (
    <>
      <span className="rounded-lg bg-white p-1.5">
        <Icon className="size-5 text-primary" />
      </span>
      <span className="text-lg font-bold">LegalMateVN</span>
      {look.badge && (
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">
          {t(look.badge)}
        </span>
      )}
    </>
  );

  return (
    <div className="flex min-h-dvh bg-muted/40 font-sans">
      <aside className="relative hidden w-[44%] max-w-2xl overflow-hidden bg-red-950 text-white lg:block">
        <Image src={look.image} alt="" fill sizes="44vw" className="object-cover opacity-25" priority />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          {look.linksHome ? (
            <Link href="/" className="inline-flex items-center gap-2.5 self-start">
              {brand}
            </Link>
          ) : (
            <span className="inline-flex items-center gap-2.5">{brand}</span>
          )}

          <div className="space-y-8">
            <h1 className="max-w-md text-3xl leading-tight font-bold text-balance xl:text-4xl">
              {t(look.pitchTitle)}
            </h1>
            <ul className="space-y-5">
              {look.pitch.map(({ icon: ItemIcon, title: itemTitle, body }) => (
                <li key={itemTitle} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                    <ItemIcon className="size-5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{t(itemTitle)}</span>
                    <span className="mt-0.5 block text-sm text-red-100/80">{t(body)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-red-100/60">© {new Date().getFullYear()} LegalMateVN</p>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          {look.linksHome ? (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" />
              {t("authShell.backHome")}
            </Link>
          ) : (
            <span />
          )}
          <HeaderMenu />
        </div>

        <div className="flex flex-1 flex-col justify-center px-4 pb-12 sm:px-6">
          <div className="mx-auto w-full max-w-md">
            <div className="flex justify-center lg:hidden">
              <span className="rounded-xl bg-primary p-3 shadow-lg">
                <Icon className="size-8 text-primary-foreground" />
              </span>
            </div>
            <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground lg:mt-0">
              {title}
            </h2>
            <p className="mt-2 text-center text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-8 rounded-2xl border border-border bg-card px-4 py-8 shadow sm:px-10">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
