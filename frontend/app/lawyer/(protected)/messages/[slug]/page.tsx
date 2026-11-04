"use client";

import { use } from "react";

import { Messenger } from "@/components/messenger/messenger";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

export default function LawyerMessageRoomPage({
  params,
}: PageProps<"/lawyer/messages/[slug]">) {
  const { slug } = use(params);
  const { t } = useTranslation();
  useDocumentTitle(t("chat.inboxTitle"));

  return (
    <Messenger
      basePath="/lawyer/messages"
      consultationBasePath="/lawyer/consultations"
      activeSlug={slug}
      className="h-[calc(100svh-3.5rem)]"
    />
  );
}
