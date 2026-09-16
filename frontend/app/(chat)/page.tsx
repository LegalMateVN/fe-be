"use client";

import ChatInterface from "@/components/chat-interface";

// Route "/" = the "new conversation" screen (not attached to any session
// yet). The logic to select/route to a real session lives in
// ChatInterface + the /sessions/[slug] route — see the notes in
// chat-interface.tsx.
export default function ChatHomePage() {
  return <ChatInterface />;
}
