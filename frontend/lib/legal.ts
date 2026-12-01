import type { TranslationKey } from "@/lib/i18n/translations";
import type { LegalDocumentSlug } from "@/types/legal";

// The legal documents (backend/src/modules/legal), in the order they are
// listed: everyone agrees to the first two at sign-up, a lawyer to all three.
export const LEGAL_DOCUMENTS: {
  slug: LegalDocumentSlug;
  label: TranslationKey;
}[] = [
  { slug: "terms-of-use", label: "legal.termsOfUse" },
  { slug: "privacy-policy", label: "legal.privacyPolicy" },
  { slug: "lawyer-terms", label: "legal.lawyerTerms" },
];

export function isLegalDocumentSlug(slug: string): slug is LegalDocumentSlug {
  return LEGAL_DOCUMENTS.some((document) => document.slug === slug);
}

// Terms & policies live in two frames, like the rest of each area: the
// public site's (guests and clients) and the lawyer portal's. A lawyer
// opening the site's (a link in the footer or in a document) is sent to
// theirs (lib/portal.ts). The admin owns the platform and has none.
export const LEGAL_INDEX_HREF = "/legal";
export const LAWYER_LEGAL_INDEX_HREF = "/lawyer/legal";
export type LegalBase = typeof LEGAL_INDEX_HREF | typeof LAWYER_LEGAL_INDEX_HREF;

export function legalHref(slug: LegalDocumentSlug, base: LegalBase = LEGAL_INDEX_HREF): string {
  return `${base}/${slug}`;
}
