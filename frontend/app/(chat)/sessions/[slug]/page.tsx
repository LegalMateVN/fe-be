"use client";

import { useParams } from "next/navigation";

import ChatInterface from "@/components/chat-interface";

// Route "/sessions/<slug>" = đang xem đúng session đó. slug (không phải id —
// xem ChatSession.slug bên BE) lấy từ URL được truyền xuống ChatInterface để
// nó tự resolve ra id thật rồi đồng bộ vào store (kể cả sau khi reload
// trang) — xem effect đồng bộ URL <-> store trong chat-interface.tsx.
export default function ChatSessionPage() {
  const params = useParams<{ slug: string }>();

  return <ChatInterface routeSessionId={params.slug} />;
}
