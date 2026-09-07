import { AsyncLocalStorage } from 'node:async_hooks';

export type Locale = 'vi' | 'en';
export const DEFAULT_LOCALE: Locale = 'vi';

const localeStorage = new AsyncLocalStorage<Locale>();

// Được set 1 lần bởi LocaleMiddleware ở đầu request — nhờ AsyncLocalStorage,
// mọi guard/pipe/controller/service nằm sâu trong cùng chuỗi async của
// request đó đều đọc lại được đúng locale qua getCurrentLocale() mà không
// cần truyền tay qua từng tham số hàm.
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
