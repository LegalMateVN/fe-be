"use client";

import { Messenger } from "@/components/messenger/messenger";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

// The lawyer's messages. Same screen as the client's — the thread itself
// says which side the viewer is on (§3.2) — inside the portal frame, so
// the height is the viewport minus the portal's own header.
export default function LawyerMessagesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <Messenger
      basePath="/lawyer/messages"
      consultationBasePath="/lawyer/consultations"
      activeSlug={null}
      className="h-[calc(100svh-3.5rem)]"
    />
  );
}
