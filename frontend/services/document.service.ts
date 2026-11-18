import { apiClient, type ApiEnvelope } from "./api-client";
import type { AxiosProgressEvent } from "axios";
import type {
  DocumentIngestionStatus,
  DocumentViewUrl,
  LegalDocument,
  UpdateDocumentPayload,
  UploadDocumentPayload,
} from "@/types/document";
import type { PaginatedResponse } from "@/types/pagination";

const VALIDITY_FIELDS = [
  "documentNumber",
  "issuedDate",
  "effectiveDate",
  "expiredDate",
  "validityStatus",
  "replacedBy",
] as const;

export interface UploadDocumentProgress {
  loaded: number;
  total?: number;
  percent: number | null;
}

export interface UploadDocumentOptions {
  onUploadProgress?: (progress: UploadDocumentProgress) => void;
}

export type DocumentFileTypeFilter = "PDF" | "DOCX" | "TXT";
export type DocumentSortBy =
  | "title"
  | "originalFileName"
  | "size"
  | "uploadedAt";
export type SortOrder = "ASC" | "DESC";

export type DocumentDeletedFilter = "active" | "deleted";

export interface GetDocumentsParams {
  page: number;
  limit: number;
  search?: string;
  status?: DocumentIngestionStatus;
  fileType?: DocumentFileTypeFilter;
  deletedFilter?: DocumentDeletedFilter;
  sortBy?: DocumentSortBy;
  sortOrder?: SortOrder;
}

export async function getDocuments(
  params: GetDocumentsParams,
): Promise<PaginatedResponse<LegalDocument>> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument[]>>(
    "/documents",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function uploadDocument(
  payload: UploadDocumentPayload,
  options?: UploadDocumentOptions,
): Promise<LegalDocument> {
  const formData = new FormData();
  formData.append("title", payload.title);
  for (const field of VALIDITY_FIELDS) {
    const value = payload[field];
    if (value) formData.append(field, value);
  }
  if (payload.relations?.length) {
    formData.append("relations", JSON.stringify(payload.relations));
  }
  formData.append("file", payload.file);

  const response = await apiClient.post<ApiEnvelope<LegalDocument>>(
    "/documents",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event: AxiosProgressEvent) => {
        if (!options?.onUploadProgress) return;

        const total = event.total ?? payload.file.size;
        const percent = total
          ? Math.min(100, Math.round((event.loaded / total) * 100))
          : null;

        options.onUploadProgress({
          loaded: event.loaded,
          total,
          percent,
        });
      },
    },
  );
  return response.data.data;
}

export async function getDocument(id: number): Promise<LegalDocument> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument>>(
    `/documents/${id}`,
  );
  return response.data.data;
}

// Looks up a document by the slug in the URL (/documents/:slug/view) —
// returns the real id to use for every other API (content, view-url,...)
// as before.
export async function getDocumentBySlug(slug: string): Promise<LegalDocument> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument>>(
    `/documents/slug/${slug}`,
  );
  return response.data.data;
}

export async function getViewUrl(id: number): Promise<DocumentViewUrl> {
  const response = await apiClient.get<ApiEnvelope<DocumentViewUrl>>(
    `/documents/${id}/view-url`,
  );
  return response.data.data;
}

// Returns the file's real bytes (not wrapped in an ApiEnvelope) — used to
// render docx right in the browser with docx-preview, unlike getViewUrl
// (a public presigned URL for PDF/TXT).
export async function getDocumentContent(id: number): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

// The PDF used for DISPLAY (the source-viewing panel in chat) — an
// original PDF is returned as-is, DOCX/TXT has already been converted by
// the BE via LibreOffice at upload time (or converted lazily on first
// read for an older document that doesn't have it yet). The FE only
// needs a single PDF viewer (PdfCitationViewer) for every file type
// thanks to this endpoint.
export async function getDocumentDisplayContent(id: number): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/display-content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

// The normalized text (before chunking/embedding) — only exists after a
// document has been ingested successfully at least once
// (LegalDocument.normalizedObjectKey).
export async function getNormalizedDocumentContent(
  id: number,
): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/normalized-content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

// Title and/or validity — only the fields sent change.
export async function updateDocument(
  id: number,
  payload: UpdateDocumentPayload,
): Promise<LegalDocument> {
  const response = await apiClient.patch<ApiEnvelope<LegalDocument>>(
    `/documents/${id}`,
    payload,
  );
  return response.data.data;
}

export async function deleteDocument(id: number): Promise<void> {
  await apiClient.delete(`/documents/${id}`);
}

export async function permanentlyDeleteDocument(id: number): Promise<void> {
  await apiClient.delete(`/documents/${id}/permanent`);
}

export async function restoreDocument(id: number): Promise<LegalDocument> {
  const response = await apiClient.patch<ApiEnvelope<LegalDocument>>(
    `/documents/${id}/restore`,
  );
  return response.data.data;
}

export async function cancelIngestion(id: number): Promise<LegalDocument> {
  const response = await apiClient.patch<ApiEnvelope<LegalDocument>>(
    `/documents/${id}/cancel-ingestion`,
  );
  return response.data.data;
}
