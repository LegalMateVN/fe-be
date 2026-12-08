import type { Locale } from '../../i18n/locale-context';

// The documents a person agrees to when signing up: everyone the terms of
// use and the privacy policy, a lawyer the lawyer rules as well. Their
// text lives next to this file (content/<slug>.<locale>.md), Vietnamese
// being the authoritative one.
export const LEGAL_DOCUMENT_SLUGS = [
  'terms-of-use',
  'privacy-policy',
  'lawyer-terms',
] as const;
export type LegalDocumentSlug = (typeof LEGAL_DOCUMENT_SLUGS)[number];

// One version for the whole set, stored on the account at sign-up
// (Users.termsVersion). Bump it, and the effective date, whenever any of
// the documents changes in substance.
export const LEGAL_DOCUMENTS_VERSION = '2026-12-08';
export const LEGAL_DOCUMENTS_EFFECTIVE_DATE = '2026-12-08';

export const LEGAL_DOCUMENT_TITLES: Record<
  LegalDocumentSlug,
  Record<Locale, string>
> = {
  'terms-of-use': { vi: 'Điều khoản sử dụng', en: 'Terms of Use' },
  'privacy-policy': { vi: 'Chính sách bảo mật', en: 'Privacy Policy' },
  'lawyer-terms': {
    vi: 'Quy định dành cho luật sư',
    en: 'Rules for Lawyers',
  },
};

export function isLegalDocumentSlug(slug: string): slug is LegalDocumentSlug {
  return (LEGAL_DOCUMENT_SLUGS as readonly string[]).includes(slug);
}

// "{{name}}" placeholders in a document, filled with the platform's live
// figures so an admin's change to a fee or a deadline shows here at once
// (the same idea as the AI's usage guide). An unknown name stays as it is,
// which the tests catch.
export function fillPlaceholders(
  text: string,
  values: Record<string, string>,
): string {
  return text.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? values[name] : match,
  );
}
