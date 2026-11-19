export type DocumentIngestionStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

// Whether the law still applies (ai-upgrade-plan.md Phần 4, mục E) — the
// AI ranks expired documents lower and says so when it cites one.
export type DocumentValidityStatus = "in_force" | "expired" | "partially_expired";

export interface DocumentValidity {
  documentNumber: string | null;
  // Calendar dates, "YYYY-MM-DD".
  issuedDate: string | null;
  effectiveDate: string | null;
  expiredDate: string | null;
  validityStatus: DocumentValidityStatus;
  replacedBy: string | null;
}

// "Liên kết văn bản cũ": a newer document replaces or amends an older one
// of the store; the older one's validity follows automatically (backend
// document-relations.ts).
export type DocumentRelationType = "replaces" | "amends";

export interface DocumentRelationInput {
  documentId: number;
  type: DocumentRelationType;
}

export interface LinkedDocumentSummary {
  id: number;
  title: string;
  documentNumber: string | null;
  isDeleted?: boolean;
}

export interface DocumentLinks {
  replaces: LinkedDocumentSummary[];
  amends: LinkedDocumentSummary[];
  replacedBy: LinkedDocumentSummary[];
  amendedBy: LinkedDocumentSummary[];
}

export interface LegalDocument extends DocumentValidity {
  id: number;
  // Used to route "/documents/:slug/view" instead of exposing `id` in the
  // URL.
  slug: string;
  title: string;
  originalFileName: string;
  objectKey: string;
  mimeType: string;
  size: number;
  ingestionStatus: DocumentIngestionStatus;
  ingestionError: string | null;
  totalChunks: number | null;
  processedChunks: number;
  totalPages: number | null;
  processedPages: number;
  processedAt: string | null;
  normalizedObjectKey: string | null;
  isDeleted: boolean;
  uploadedAt: string;
  updatedAt: string;
  // Admin list / detail only.
  links?: DocumentLinks;
}

export interface UploadDocumentPayload extends Partial<DocumentValidity> {
  title: string;
  file: File;
  relations?: DocumentRelationInput[];
}

export interface UpdateDocumentPayload extends Partial<DocumentValidity> {
  title?: string;
  // When sent, replaces every link of the document ([] removes them all).
  relations?: DocumentRelationInput[];
}

export interface DocumentViewUrl {
  url: string;
  expiresInSeconds: number;
}

const DOCX_MIME_PREFIX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// A browser has no ready-made engine to view docx (unlike PDF/TXT) —
// used to decide whether to open a presigned URL (PDF/TXT) or a
// dedicated self-rendering viewer page (docx).
export function isDocxMimeType(mimeType: string): boolean {
  return mimeType.startsWith(DOCX_MIME_PREFIX);
}
