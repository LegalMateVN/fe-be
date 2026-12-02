"use client";

import Link from "next/link";

import { BrandMark } from "@/components/brand-mark";
import { LAWYER_REGISTER_HREF, lawyersHref } from "@/components/site/site-header";
import { useTranslation } from "@/hooks/use-translation";
import { GUIDE_INDEX_HREF } from "@/lib/guide";
import type { TranslationKey } from "@/lib/i18n/translations";
import { LEGAL_DOCUMENTS, legalHref } from "@/lib/legal";
import { loginPathFor } from "@/lib/portal";

const COLUMNS: {
  title: TranslationKey;
  links: { href: string; label: TranslationKey }[];
}[] = [
  {
    title: "site.footerServices",
    links: [
      { href: "/assistant", label: "site.navAssistant" },
      { href: lawyersHref(), label: "site.footerFindLawyer" },
    ],
  },
  {
    title: "site.footerForLawyers",
    links: [
      { href: LAWYER_REGISTER_HREF, label: "site.footerLawyerRegister" },
      { href: loginPathFor("lawyer"), label: "site.footerLawyerLogin" },
    ],
  },
  {
    title: "site.footerSupport",
    links: [
      { href: GUIDE_INDEX_HREF, label: "site.navUserGuide" },
      { href: "/#how-it-works", label: "site.navHowItWorks" },
      { href: "/#faq", label: "home.faqTitle" },
    ],
  },
];

export function SiteFooter() {
  const { t } = useTranslation();

  return (
    <footer className="bg-red-950 text-red-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-12 sm:px-6 lg:flex-row lg:justify-between">
        <div className="space-y-4">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark className="ring-0" />
            <span className="text-lg font-bold text-white">LegalMateVN</span>
          </Link>
          <p className="max-w-sm text-sm leading-relaxed text-red-100/75">
            {t("site.footerDescription")}
          </p>
        </div>

        {/* Link columns sit on the right, the brand on the left. */}
        <div className="grid grid-cols-2 gap-x-10 gap-y-8 sm:grid-cols-3 lg:gap-x-20">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="mb-3 text-sm font-semibold text-white">
                {t(column.title)}
              </h3>
              <ul className="space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-red-100/75 transition-colors hover:text-white"
                    >
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* The page's very end, where the AI and messages launchers stand:
          on a phone the bar ends below them, beside the page it keeps
          their column free — so no line of it stays under them. */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 pb-40 text-xs text-red-100/60 sm:px-6 md:flex-row md:items-center md:justify-between md:pr-24 md:pb-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-5">
            <p>
              © {new Date().getFullYear()} {t("site.footerRights")}
            </p>
            <nav
              aria-label={t("legal.sectionTitle")}
              className="flex flex-wrap gap-x-4 gap-y-1"
            >
              {LEGAL_DOCUMENTS.map((document) => (
                <Link
                  key={document.slug}
                  href={legalHref(document.slug)}
                  className="transition-colors hover:text-white"
                >
                  {t(document.label)}
                </Link>
              ))}
            </nav>
          </div>
          <p className="md:max-w-xl md:text-right">{t("site.footerDisclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}
