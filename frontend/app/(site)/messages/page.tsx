"use client";

import { ConversationList } from "@/components/consultation/conversation-list";
import { RequireClient } from "@/components/consultation/require-client";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

// The client's conversations. A thread is opened through its consultation,
// which is where the chat room and the booking's state live together.
export default function MessagesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <RequireClient>
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">{t("chat.inboxTitle")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("chat.inboxSubtitleUser")}
          </p>
        </header>
        <ConversationList roomHref={(slug) => `/messages/${slug}`} />
      </div>
    </RequireClient>
  );
}
