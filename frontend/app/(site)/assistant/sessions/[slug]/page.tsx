"use client";

import { useParams } from "next/navigation";

import ChatInterface from "@/components/chat-interface";

// Route "/assistant/sessions/<slug>" = currently viewing that exact session. The
// slug (not the id — see ChatSession.slug on the BE) taken from the URL
// is passed down to ChatInterface for it to resolve into the real id and
// sync it into the store (even after a page reload) — see the URL <->
// store sync effect in chat-interface.tsx.
export default function ChatSessionPage() {
  const params = useParams<{ slug: string }>();

  return <ChatInterface routeSessionId={params.slug} />;
}
