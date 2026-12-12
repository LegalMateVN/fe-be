import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  AvailabilityStatus,
  LawyerAvailability,
  LawyerDocument,
  LawyerDocumentType,
  LawyerExperiencePayload,
  LawyerPreview,
  LawyerServicePayload,
  MyAvailabilityResponse,
  MyLawyerProfile,
  MyLawyerFee,
  MyServicesResponse,
  TimeRange,
  UpdateCredentialUpdatePayload,
  UpdateLawyerProfilePayload,
  UpdateLawyerServicePayload,
} from "@/types/lawyer";

// The logged-in lawyer's own profile (backend: LawyerMeController). Every
// profile mutation returns the full updated profile.

// The lawyer's own switch for instant consultations
// (phase2-data-model.md §4). Ignored while they are offline, since
// nothing would reach them — the answer says what it ended up as.
export async function setAvailableNow(
  availableNow: boolean,
): Promise<AvailabilityStatus> {
  const response = await apiClient.patch<
    ApiEnvelope<{ availabilityStatus: AvailabilityStatus }>
  >("/lawyers/me/availability", { availableNow });
  return response.data.data.availabilityStatus;
}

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

export async function addCredentialUpdateExperience(
  payload: LawyerExperiencePayload,
): Promise<MyLawyerProfile> {
  const response = await apiClient.post<ApiEnvelope<MyLawyerProfile>>(
    "/lawyers/me/credential-update/experiences",
    payload,
  );
  return response.data.data;
}

export async function deleteCredentialUpdateExperience(
  id: number,
): Promise<MyLawyerProfile> {
  const response = await apiClient.delete<ApiEnvelope<MyLawyerProfile>>(
    `/lawyers/me/credential-update/experiences/${id}`,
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

// ---- Services and open hours (backend: LawyerScheduleController). Every
// mutation returns the whole updated list.

// The fee a client hiring me now is charged, and the new-lawyer fee while
// it runs (the portal's countdown card).
export async function getMyFee(): Promise<MyLawyerFee> {
  const response = await apiClient.get<ApiEnvelope<MyLawyerFee>>("/lawyers/me/fee");
  return response.data.data;
}

export async function getMyServices(): Promise<MyServicesResponse> {
  const response =
    await apiClient.get<ApiEnvelope<MyServicesResponse>>("/lawyers/me/services");
  return response.data.data;
}

export async function createService(
  payload: LawyerServicePayload,
): Promise<MyServicesResponse> {
  const response = await apiClient.post<ApiEnvelope<MyServicesResponse>>(
    "/lawyers/me/services",
    payload,
  );
  return response.data.data;
}

export async function updateService(
  id: number,
  payload: UpdateLawyerServicePayload,
): Promise<MyServicesResponse> {
  const response = await apiClient.patch<ApiEnvelope<MyServicesResponse>>(
    `/lawyers/me/services/${id}`,
    payload,
  );
  return response.data.data;
}

export async function deleteService(id: number): Promise<MyServicesResponse> {
  const response = await apiClient.delete<ApiEnvelope<MyServicesResponse>>(
    `/lawyers/me/services/${id}`,
  );
  return response.data.data;
}

export async function getMyAvailability(): Promise<MyAvailabilityResponse> {
  const response = await apiClient.get<ApiEnvelope<MyAvailabilityResponse>>(
    "/lawyers/me/availabilities",
  );
  return response.data.data;
}

export async function addAvailabilities(
  windows: TimeRange[],
): Promise<MyAvailabilityResponse> {
  const response = await apiClient.post<ApiEnvelope<MyAvailabilityResponse>>(
    "/lawyers/me/availabilities",
    { windows },
  );
  return response.data.data;
}

export async function deleteAvailability(
  id: number,
): Promise<MyAvailabilityResponse> {
  const response = await apiClient.delete<ApiEnvelope<MyAvailabilityResponse>>(
    `/lawyers/me/availabilities/${id}`,
  );
  return response.data.data;
}

// Removes a window that has bookings in it: the backend rejects or cancels
// each one (refunded in full, `reason` sent to the client) in the same
// transaction.
export async function forceDeleteAvailability(
  id: number,
  reason: string,
): Promise<MyAvailabilityResponse> {
  const response = await apiClient.post<ApiEnvelope<MyAvailabilityResponse>>(
    `/lawyers/me/availabilities/${id}/force-delete`,
    { reason },
  );
  return response.data.data;
}

// "View as a client" (backend: LawyerScheduleController): the same data as
// GET /lawyers/:slug and its availability, but also before approval.
export async function getMyPreview(): Promise<LawyerPreview> {
  const response =
    await apiClient.get<ApiEnvelope<LawyerPreview>>("/lawyers/me/preview");
  return response.data.data;
}

export async function getMyPreviewAvailability(): Promise<LawyerAvailability> {
  const response = await apiClient.get<ApiEnvelope<LawyerAvailability>>(
    "/lawyers/me/preview/availability",
  );
  return response.data.data;
}
