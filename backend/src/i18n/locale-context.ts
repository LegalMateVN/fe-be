import { AsyncLocalStorage } from 'node:async_hooks';

export type Locale = 'vi' | 'en';
export const DEFAULT_LOCALE: Locale = 'vi';

const localeStorage = new AsyncLocalStorage<Locale>();

// Set once by LocaleMiddleware at the start of a request — thanks to
// AsyncLocalStorage, every guard/pipe/controller/service deep within that
// same request's async chain can read back the correct locale via
// getCurrentLocale() without having to pass it manually through every
// function parameter.
export function runWithLocale<T>(locale: Locale, callback: () => T): T {
  return localeStorage.run(locale, callback);
}

export function getCurrentLocale(): Locale {
  return localeStorage.getStore() ?? DEFAULT_LOCALE;
}

export function parseLocale(
  headerValue: string | string[] | undefined,
): Locale {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  return raw?.toLowerCase().startsWith('en') ? 'en' : DEFAULT_LOCALE;
}
