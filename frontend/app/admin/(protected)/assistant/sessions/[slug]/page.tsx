"use client";

import { useParams } from "next/navigation";

import ChatInterface from "@/components/chat-interface";

// One conversation of the admin's assistant, like the client's
// /assistant/sessions/[slug].
export default function AdminAssistantSessionPage() {
  const params = useParams<{ slug: string }>();

  return (
    <ChatInterface basePath="/admin/assistant" routeSessionId={params.slug} />
  );
}
