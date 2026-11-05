"use client";

import { use } from "react";

import { Messenger } from "@/components/messenger/messenger";
import { RequireClient } from "@/components/consultation/require-client";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

export default function MessageRoomPage({
  params,
}: PageProps<"/messages/[slug]">) {
  const { slug } = use(params);
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <RequireClient>
      <Messenger
        basePath="/messages"
        consultationBasePath="/consultations"
        activeSlug={slug}
        className="h-full"
      />
    </RequireClient>
  );
}
