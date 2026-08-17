import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  DocumentViewUrl,
  LegalDocument,
  UpdateDocumentPayload,
  UploadDocumentPayload,
} from "@/types/document";

export async function getDocuments(search?: string): Promise<LegalDocument[]> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument[]>>(
    "/documents",
    { params: search ? { search } : undefined },
  );
  return response.data.data;
}

export async function uploadDocument(
  payload: UploadDocumentPayload,
): Promise<LegalDocument> {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("file", payload.file);

  const response = await apiClient.post<ApiEnvelope<LegalDocument>>(
    "/documents",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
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
