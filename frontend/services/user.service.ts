import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  ChangePasswordPayload,
  CreateUserPayload,
  DeleteAccountPayload,
  IssuedDeletionCode,
  SignInMethods,
  UpdateProfilePayload,
  UpdateUserPayload,
  User,
} from "@/types/user";
import type { PaginatedResponse } from "@/types/pagination";

export type UserStatusFilter = "active" | "locked" | "deleted";
export type UserRoleFilter = "user" | "lawyer";

export interface GetUsersParams {
  page: number;
  limit: number;
  search?: string;
  status?: UserStatusFilter;
  role?: UserRoleFilter;
  nameSortOrder?: "ASC" | "DESC";
}

export async function getUsers(
  params: GetUsersParams,
): Promise<PaginatedResponse<User>> {
  const response = await apiClient.get<ApiEnvelope<User[]>>("/users", {
    params,
  });
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient.get<ApiEnvelope<User>>("/users/me");
  return response.data.data;
}

export async function createUser(payload: CreateUserPayload): Promise<User> {
  const response = await apiClient.post<ApiEnvelope<User>>("/users", payload);
  return response.data.data;
}

export async function updateUser(
  id: number | string,
  payload: UpdateUserPayload,
): Promise<User> {
  const response = await apiClient.patch<ApiEnvelope<User>>(
    `/users/${id}`,
    payload,
  );
  return response.data.data;
}

export async function updateCurrentUser(
  payload: UpdateProfilePayload,
): Promise<User> {
  const response = await apiClient.patch<ApiEnvelope<User>>(
    "/users/me",
    payload,
  );
  return response.data.data;
}

export async function changePassword(
  payload: ChangePasswordPayload,
): Promise<void> {
  await apiClient.patch("/users/me/password", payload);
}

export async function uploadAvatar(file: File): Promise<User> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.patch<ApiEnvelope<User>>(
    "/users/me/avatar",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.data;
}

export async function removeAvatar(): Promise<User> {
  const response =
    await apiClient.delete<ApiEnvelope<User>>("/users/me/avatar");
  return response.data.data;
}

// Soft delete — restorable by an admin until the grace period ends.
export async function deleteUser(id: number | string): Promise<void> {
  await apiClient.delete(`/users/${id}`);
}

// Deletes an account that still holds money: the balance is written out of
// the system and the admin hands it over by other means (see §7).
export interface ForcedDeletion {
  deletedId: number;
  refundedAmount: number;
  cancelledConsultations: number;
}

export async function forceDeleteUser(
  id: number | string,
  note: string,
): Promise<ForcedDeletion> {
  const response = await apiClient.post<ApiEnvelope<ForcedDeletion>>(
    `/users/${id}/force-delete`,
    { note },
  );
  return response.data.data;
}

export async function restoreUser(id: number | string): Promise<User> {
  const response = await apiClient.post<ApiEnvelope<User>>(
    `/users/${id}/restore`,
  );
  return response.data.data;
}

export async function deleteCurrentUser(
  payload: DeleteAccountPayload,
): Promise<void> {
  await apiClient.delete("/users/me", { data: payload });
}

export async function getSignInMethods(): Promise<SignInMethods> {
  const response = await apiClient.get<ApiEnvelope<SignInMethods>>(
    "/users/me/sign-in-methods",
  );
  return response.data.data;
}

// Only when the account has a password to sign in with instead.
export async function unlinkGoogle(): Promise<SignInMethods> {
  const response = await apiClient.delete<ApiEnvelope<SignInMethods>>(
    "/users/me/sign-in-methods/google",
  );
  return response.data.data;
}

// For an account without a password: deleteCurrentUser then takes the code.
export async function requestDeletionCode(): Promise<IssuedDeletionCode> {
  const response = await apiClient.post<ApiEnvelope<IssuedDeletionCode>>(
    "/users/me/deletion-code",
  );
  return response.data.data;
}

export async function getDeletionGraceDays(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ graceDays: number }>>(
    "/users/deletion-policy",
  );
  return response.data.data.graceDays;
}
