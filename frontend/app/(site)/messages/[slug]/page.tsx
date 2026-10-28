"use client";

import { useParams } from "next/navigation";

import { ChatPanel } from "@/components/consultation/chat-panel";
import { BackLink } from "@/components/consultation/consultation-detail-parts";
import { RequireClient } from "@/components/consultation/require-client";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

// One conversation on its own page, for someone who came from the inbox
// rather than from the consultation.
export default function MessageRoomPage() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <RequireClient>
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
        <BackLink href="/messages" label={t("chat.inboxTitle")} />
        <ChatPanel conversationSlug={slug} />
      </div>
    </RequireClient>
  );
}
