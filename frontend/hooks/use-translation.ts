"use client";

import { useLocaleStore } from "@/store/locale-store";
import { translate, type TranslationKey } from "@/lib/i18n/translations";

export function useTranslation() {
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);

  const t = (key: TranslationKey) => translate(locale, key);

  return { t, locale, setLocale };
}
