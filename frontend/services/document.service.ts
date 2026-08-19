import { apiClient, type ApiEnvelope } from "./api-client";
import type { AxiosProgressEvent } from "axios";
import type {
  DocumentViewUrl,
  LegalDocument,
  UpdateDocumentPayload,
  UploadDocumentPayload,
} from "@/types/document";

export interface UploadDocumentProgress {
  loaded: number;
  total?: number;
  percent: number | null;
}

export interface UploadDocumentOptions {
  onUploadProgress?: (progress: UploadDocumentProgress) => void;
}

export async function getDocuments(search?: string): Promise<LegalDocument[]> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument[]>>(
    "/documents",
    { params: search ? { search } : undefined },
  );
  return response.data.data;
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

export async function getViewUrl(id: number): Promise<DocumentViewUrl> {
  const response = await apiClient.get<ApiEnvelope<DocumentViewUrl>>(
    `/documents/${id}/view-url`,
  );
  return response.data.data;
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
