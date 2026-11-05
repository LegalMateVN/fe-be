import { apiClient, type ApiEnvelope } from "./api-client";
import type { QuestionStats, UnansweredQuestion } from "@/types/question-stats";

// `days` left out reads the whole history.
export async function getQuestionStats(days?: number): Promise<QuestionStats> {
  const response = await apiClient.get<ApiEnvelope<QuestionStats>>(
    "/question-stats",
    { params: days ? { days } : undefined },
  );
  return response.data.data;
}

export async function getUnansweredQuestions(
  days?: number,
  limit?: number,
): Promise<UnansweredQuestion[]> {
  const response = await apiClient.get<ApiEnvelope<UnansweredQuestion[]>>(
    "/question-stats/unanswered",
    { params: { ...(days ? { days } : {}), ...(limit ? { limit } : {}) } },
  );
  return response.data.data;
}
