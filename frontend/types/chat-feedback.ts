import type { FeedbackRating, FeedbackReasonCode } from "@/types/chat";

// One row of GET /admin/chat-feedback — AdminFeedbackItemDto on the BE. The
// admin page does not show the ids or the raw answerStatus.
export interface AdminChatFeedback {
  id: number;
  rating: FeedbackRating;
  reasonCode: FeedbackReasonCode | null;
  reason: string | null;
  // The AI service's request_id of the answer — look it up with
  // ai/scripts/print_request_trace.py. Null on answers from before it was stored.
  requestId: string | null;
  messageId: string;
  sessionId: number;
  user: { id: number; name: string; email: string } | null;
  question: string | null;
  answer: string | null;
  answerStatus: string | null;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminChatFeedbackCounts {
  up: number;
  down: number;
}
