"use client";

import { useParams } from "next/navigation";

import ChatInterface from "@/components/chat-interface";

// One conversation of the lawyer's assistant, like the client's
// /assistant/sessions/[slug].
export default function LawyerAssistantSessionPage() {
  const params = useParams<{ slug: string }>();

  return (
    <ChatInterface basePath="/lawyer/assistant" routeSessionId={params.slug} />
  );
}
