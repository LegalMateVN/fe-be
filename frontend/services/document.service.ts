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

// Tra cứu tài liệu bằng slug trên URL (/documents/:slug/view) — trả về id
// thật để dùng cho mọi API còn lại (content, view-url,...) như trước giờ.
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

// Trả về bytes thật của file (không bọc trong ApiEnvelope) — dùng để render
// docx ngay trên trình duyệt bằng docx-preview, khác getViewUrl (presigned
// URL public cho PDF/TXT).
export async function getDocumentContent(id: number): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

// Bản PDF dùng để HIỂN THỊ (panel xem nguồn trong chat) — PDF gốc trả về y
// nguyên, DOCX/TXT đã được BE convert qua LibreOffice lúc upload (hoặc convert
// bù ngay lần đầu nếu tài liệu cũ chưa có). FE chỉ cần đúng 1 trình xem PDF
// (PdfCitationViewer) cho mọi loại file nhờ endpoint này.
export async function getDocumentDisplayContent(id: number): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/display-content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

// Bản text đã chuẩn hóa (trước khi chunk/embed) — chỉ có sau khi tài liệu
// đã ingest thành công ít nhất 1 lần (LegalDocument.normalizedObjectKey).
export async function getNormalizedDocumentContent(
  id: number,
): Promise<ArrayBuffer> {
  const response = await apiClient.get<ArrayBuffer>(
    `/documents/${id}/normalized-content`,
    { responseType: "arraybuffer" },
  );
  return response.data;
}

export async function updateDocumentTitle(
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
