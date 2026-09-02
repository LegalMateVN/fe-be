export type DocumentIngestionStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface LegalDocument {
  id: number;
  title: string;
  originalFileName: string;
  objectKey: string;
  mimeType: string;
  size: number;
  ingestionStatus: DocumentIngestionStatus;
  ingestionError: string | null;
  totalChunks: number | null;
  processedChunks: number;
  processedAt: string | null;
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
