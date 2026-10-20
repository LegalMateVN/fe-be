import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  PracticeArea,
  PracticeAreaPayload,
  UpdatePracticeAreaPayload,
} from "@/types/practice-area";

// Active areas only — public, used by the lawyer profile form.
export async function getPracticeAreas(): Promise<PracticeArea[]> {
  const response =
    await apiClient.get<ApiEnvelope<PracticeArea[]>>("/practice-areas");
  return response.data.data;
}

// Every area, hidden ones included — admin only.
export async function getAllPracticeAreas(): Promise<PracticeArea[]> {
  const response = await apiClient.get<ApiEnvelope<PracticeArea[]>>(
    "/admin/practice-areas",
  );
  return response.data.data;
}

export async function createPracticeArea(
  payload: PracticeAreaPayload,
): Promise<PracticeArea> {
  const response = await apiClient.post<ApiEnvelope<PracticeArea>>(
    "/admin/practice-areas",
    payload,
  );
  return response.data.data;
}

export async function updatePracticeArea(
  id: number,
  payload: UpdatePracticeAreaPayload,
): Promise<PracticeArea> {
  const response = await apiClient.patch<ApiEnvelope<PracticeArea>>(
    `/admin/practice-areas/${id}`,
    payload,
  );
  return response.data.data;
}
