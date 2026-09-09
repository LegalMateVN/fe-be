"use client";

import { useEffect } from "react";
import { useTranslation } from "@/hooks/use-translation";

export function LocaleEffect() {
  const { locale } = useTranslation();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
