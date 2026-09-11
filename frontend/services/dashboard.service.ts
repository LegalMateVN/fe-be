import { apiClient, type ApiEnvelope } from "./api-client";
import type { DailyStats, DashboardStats } from "@/types/dashboard";

export async function getDashboardStats(): Promise<DashboardStats> {
  const response =
    await apiClient.get<ApiEnvelope<DashboardStats>>("/dashboard/stats");
  return response.data.data;
}

export async function getDailyStats(month: string): Promise<DailyStats> {
  const response = await apiClient.get<ApiEnvelope<DailyStats>>(
    "/dashboard/daily-stats",
    { params: { month } },
  );
  return response.data.data;
}
