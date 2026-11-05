"use client";

import { Messenger } from "@/components/messenger/messenger";
import { RequireClient } from "@/components/consultation/require-client";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

// The client's messages, one screen tall (SiteShell gives this route the
// app frame, like /assistant). With no thread chosen the middle column
// says so; on a phone only the list shows.
export default function MessagesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <RequireClient>
      <Messenger
        basePath="/messages"
        consultationBasePath="/consultations"
        activeSlug={null}
        className="h-full"
      />
    </RequireClient>
  );
}
