"use client";

import { useParams } from "next/navigation";

import { ChatPanel } from "@/components/consultation/chat-panel";
import { BackLink } from "@/components/consultation/consultation-detail-parts";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

export default function LawyerMessageRoomPage() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <BackLink href="/lawyer/messages" label={t("chat.inboxTitle")} />
      <ChatPanel conversationSlug={slug} />
    </div>
  );
}
