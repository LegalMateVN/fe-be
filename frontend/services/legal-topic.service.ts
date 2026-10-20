import { apiClient, type ApiEnvelope } from "./api-client";
import type { LegalTopic } from "@/types/legal-topic";

// Public — random articles from the AI's corpus, a new set on every call.
export async function getLegalTopics(limit: number): Promise<LegalTopic[]> {
  const response = await apiClient.get<ApiEnvelope<LegalTopic[]>>(
    "/legal-topics",
    { params: { limit } },
  );
  return response.data.data;
}
