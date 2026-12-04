import type { TranslationKey } from "@/lib/i18n/translations";
import type { FeedbackReasonCode } from "@/types/chat";

// Shared by /admin/chat-feedback and its Excel report.

export const REASON_LABELS: Record<FeedbackReasonCode, TranslationKey> = {
  wrong: "chat.feedbackReasonWrong",
  outdated: "chat.feedbackReasonOutdated",
  incomplete: "chat.feedbackReasonIncomplete",
  off_topic: "chat.feedbackReasonOffTopic",
  hard_to_read: "chat.feedbackReasonHardToRead",
  other: "chat.feedbackReasonOther",
};

// Plain words for the AI's answer status. "answered" needs no note, and a
// status not listed here is not shown: the page is for a non-technical admin.
export const ANSWER_STATUS_LABELS: Record<string, TranslationKey> = {
  clarify: "adminChatFeedback.statusClarify",
  no_context: "adminChatFeedback.statusNoContext",
  out_of_scope: "adminChatFeedback.statusOutOfScope",
  error: "adminChatFeedback.statusError",
};
