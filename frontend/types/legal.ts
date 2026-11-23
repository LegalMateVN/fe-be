// Mirrors backend/src/modules/legal (LegalDocumentSummary, LegalDocument).
export type LegalDocumentSlug = "terms-of-use" | "privacy-policy" | "lawyer-terms";

export interface LegalDocumentSummary {
  slug: LegalDocumentSlug;
  title: string;
  version: string;
  // YYYY-MM-DD.
  effectiveDate: string;
}

export interface LegalDocument extends LegalDocumentSummary {
  // Markdown, the platform's figures already filled in.
  content: string;
}
