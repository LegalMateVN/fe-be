export type DocumentIngestionStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface LegalDocument {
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
}

export interface UploadDocumentPayload {
  title: string;
  file: File;
}

export interface UpdateDocumentPayload {
  title: string;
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
