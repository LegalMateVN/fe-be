import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AuditLogActor,
  AuditLogEntry,
  AuditLogQuery,
} from "@/types/audit-log";

export async function getAuditLogs(
  params: PageQueryParams & AuditLogQuery,
): Promise<PaginatedResponse<AuditLogEntry>> {
  const response = await apiClient.get<ApiEnvelope<AuditLogEntry[]>>(
    "/admin/audit-logs",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getAuditLogActors(): Promise<AuditLogActor[]> {
  const response = await apiClient.get<ApiEnvelope<AuditLogActor[]>>(
    "/admin/audit-logs/actors",
  );
  return response.data.data;
}

// One row's history, oldest first (a withdrawal's timeline). 100 lines is
// far more than any one request gathers.
export async function getAuditTimeline(
  targetType: AuditLogQuery["targetType"],
  targetId: number,
): Promise<AuditLogEntry[]> {
  const { items } = await getAuditLogs({
    page: 1,
    limit: 100,
    targetType,
    targetId,
    order: "ASC",
  });
  return items;
}
