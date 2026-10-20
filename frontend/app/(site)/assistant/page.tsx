"use client";

import ChatInterface from "@/components/chat-interface";

// Route "/assistant" = the "new conversation" screen (not attached to any
// session yet). The logic to select/route to a real session lives in
// ChatInterface + the /assistant/sessions/[slug] route — see the notes in
// chat-interface.tsx. "/" is the public home page, where the same chat
// runs in the floating widget (components/chat-widget.tsx).
export default function AssistantPage() {
  return <ChatInterface />;
}
