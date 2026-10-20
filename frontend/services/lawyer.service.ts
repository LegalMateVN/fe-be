import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  LawyerDocument,
  LawyerDocumentType,
  LawyerExperiencePayload,
  MyLawyerProfile,
  UpdateCredentialUpdatePayload,
  UpdateLawyerProfilePayload,
} from "@/types/lawyer";

// The logged-in lawyer's own profile (backend: LawyerMeController). Every
// profile mutation returns the full updated profile.

export async function getMyProfile(): Promise<MyLawyerProfile> {
  const response =
    await apiClient.get<ApiEnvelope<MyLawyerProfile>>("/lawyers/me");
  return response.data.data;
}

export async function updateMyProfile(
  payload: UpdateLawyerProfilePayload,
): Promise<MyLawyerProfile> {
  const response = await apiClient.patch<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me",
    payload,
  );
  return response.data.data;
}

export async function addExperience(
  payload: LawyerExperiencePayload,
): Promise<MyLawyerProfile> {
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/experiences",
    payload,
  );
  return response.data.data;
}

export async function updateExperience(
  id: number,
  payload: LawyerExperiencePayload,
): Promise<MyLawyerProfile> {
  const response = await apiClient.patch<ApiEnvelope<MyLawyerProfile>>(
    `/lawyers/me/experiences/${id}`,
    payload,
  );
  return response.data.data;
}

export async function deleteExperience(id: number): Promise<MyLawyerProfile> {
  const response = await apiClient.delete<ApiEnvelope<MyLawyerProfile>>(
    `/lawyers/me/experiences/${id}`,
  );
  return response.data.data;
}

export async function uploadDocument(
  type: LawyerDocumentType,
  file: File,
): Promise<LawyerDocument> {
  const formData = new FormData();
  formData.append("type", type);
  formData.append("file", file);
  const response = await apiClient.post<ApiEnvelope<LawyerDocument>>(
    "/lawyers/me/documents",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.data;
}

export async function deleteDocument(id: number): Promise<void> {
  await apiClient.delete(`/lawyers/me/documents/${id}`);
}

// A 5-minute signed URL — fetch it right before opening the file.
export async function getDocumentViewUrl(id: number): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/lawyers/me/documents/${id}/view-url`,
  );
  return response.data.data.url;
}

export async function submitForReview(): Promise<MyLawyerProfile> {
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/submit",
  );
  return response.data.data;
}

// ---- Credential update request (approved lawyers) ----

export async function startCredentialUpdate(): Promise<MyLawyerProfile> {
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update",
  );
  return response.data.data;
}

export async function updateCredentialUpdate(
  payload: UpdateCredentialUpdatePayload,
): Promise<MyLawyerProfile> {
  const response = await apiClient.patch<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update",
    payload,
  );
  return response.data.data;
}

export async function uploadCredentialUpdateDocument(
  type: LawyerDocumentType,
  file: File,
): Promise<MyLawyerProfile> {
  const formData = new FormData();
  formData.append("type", type);
  formData.append("file", file);
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update/documents",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.data;
}

export async function deleteCredentialUpdateDocument(
  id: number,
): Promise<MyLawyerProfile> {
  const response = await apiClient.delete<ApiEnvelope<MyLawyerProfile>>(
    `/lawyers/me/credential-update/documents/${id}`,
  );
  return response.data.data;
}

export async function submitCredentialUpdate(): Promise<MyLawyerProfile> {
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update/submit",
  );
  return response.data.data;
}

export async function cancelCredentialUpdate(): Promise<MyLawyerProfile> {
  const response = await apiClient.delete<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update",
  );
  return response.data.data;
}
