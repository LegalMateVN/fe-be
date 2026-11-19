"use client";

import ChatInterface from "@/components/chat-interface";

// The lawyer's AI assistant, full page — the same chat as the client's
// /assistant (questions about the law) plus questions about their own
// consultations, clients and earnings (staff-ai-assistant.md). The
// portal's floating bubble opens the same conversations in a panel.
export default function LawyerAssistantPage() {
  return <ChatInterface basePath="/lawyer/assistant" />;
}
