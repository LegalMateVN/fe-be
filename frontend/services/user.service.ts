import { apiClient, type ApiEnvelope } from "./api-client";
import type { CreateUserPayload, UpdateUserPayload, User } from "@/types/user";

export async function getUsers(): Promise<User[]> {
  const response = await apiClient.get<ApiEnvelope<User[]>>("/users");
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

export async function deleteUser(id: number | string): Promise<void> {
  await apiClient.delete(`/users/${id}`);
}
