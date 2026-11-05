"use client";

import { MessageSquare } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";

// The consultation page points at the thread instead of carrying a chat
// of its own: messages live in the messenger (and, from anywhere, in the
// dock), so there is one place that owns the conversation.
export function OpenChatCard({
  conversationSlug,
  basePath,
}: {
  conversationSlug: string;
  // "/messages" or "/lawyer/messages".
  basePath: string;
}) {
  const { t } = useTranslation();

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-5 shadow-sm">
      <MessageSquare className="size-5 text-primary" />
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">
        {t("chat.openFromConsultation")}
      </p>
      <Link
        href={`${basePath}/${conversationSlug}`}
        className={buttonVariants({ size: "sm" })}
        data-testid="open-chat"
      >
        {t("chat.openThread")}
      </Link>
    </section>
  );
}
