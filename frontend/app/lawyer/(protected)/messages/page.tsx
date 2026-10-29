"use client";

import { ConversationList } from "@/components/consultation/conversation-list";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

// The lawyer's conversations, same list and same service as the client's
// side — the thread itself says which side the viewer is on.
export default function LawyerMessagesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{t("chat.inboxTitle")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("chat.inboxSubtitleLawyer")}
        </p>
      </header>
      <ConversationList roomHref={(slug) => `/lawyer/messages/${slug}`} />
    </div>
  );
}
