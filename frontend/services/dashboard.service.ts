import { apiClient, type ApiEnvelope } from "./api-client";
import type { DashboardStats } from "@/types/dashboard";

export async function getDashboardStats(): Promise<DashboardStats> {
  const response =
    await apiClient.get<ApiEnvelope<DashboardStats>>("/dashboard/stats");
  return response.data.data;
}
