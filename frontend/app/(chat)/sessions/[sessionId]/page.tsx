"use client";

import { useParams } from "next/navigation";

import ChatInterface from "@/components/chat-interface";

// Route "/sessions/<id>" = đang xem đúng session đó. sessionId lấy từ URL
// được truyền xuống ChatInterface để nó tự đồng bộ vào store (kể cả sau khi
// reload trang) — xem effect đồng bộ URL <-> store trong chat-interface.tsx.
export default function ChatSessionPage() {
  const params = useParams<{ sessionId: string }>();

  return <ChatInterface routeSessionId={params.sessionId} />;
}
