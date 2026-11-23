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

// Terms & policies, from the account menus of every role: the documents
// and the agreement on record.
export const LEGAL_INDEX_HREF = "/legal";

// The page that shows one: outside every portal's shell, so a lawyer or an
// admin can read it too (the client site sends them to their own area).
export function legalHref(slug: LegalDocumentSlug): string {
  return `/legal/${slug}`;
}
