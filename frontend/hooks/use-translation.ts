"use client";

import { useCallback } from "react";

import { useLocaleStore } from "@/store/locale-store";
import { translate, type TranslationKey } from "@/lib/i18n/translations";

export function useTranslation() {
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);

  // Stable between renders while the locale stays: pages list `t` in an
  // effect's dependencies, and a new function on every render made those
  // effects refetch after each answer, in a loop (rate limited at once).
  const t = useCallback(
    (key: TranslationKey) => translate(locale, key),
    [locale],
  );

  return { t, locale, setLocale };
}
