"use client";

import ChatInterface from "@/components/chat-interface";

// The admin's AI assistant, full page — the same chat as the client's
// /assistant (questions about the law) plus questions about the platform:
// figures, pending work, a consultation or an account (staff-ai-assistant.md
// §11). The admin area's floating bubble opens the same conversations in a
// panel.
export default function AdminAssistantPage() {
  return <ChatInterface basePath="/admin/assistant" />;
}
