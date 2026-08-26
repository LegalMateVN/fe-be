"use client";

import ChatInterface from "@/components/chat-interface";

// Route "/" = màn hình "cuộc trò chuyện mới" (chưa gắn với session nào).
// Logic chọn/route theo session thật nằm ở ChatInterface + route
// /sessions/[sessionId] — xem ghi chú trong chat-interface.tsx.
export default function ChatHomePage() {
  return <ChatInterface />;
}
