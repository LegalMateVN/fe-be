export type DocumentIngestionStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface LegalDocument {
  id: number;
  // Dùng để route "/documents/:slug/view" thay vì lộ `id` trên URL.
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

// Trình duyệt không có engine xem docx sẵn (khác PDF/TXT) — dùng để quyết
// định mở presigned URL (PDF/TXT) hay trang xem riêng tự render (docx).
export function isDocxMimeType(mimeType: string): boolean {
  return mimeType.startsWith(DOCX_MIME_PREFIX);
}
