"use client";

import { AlertCircle, Loader2, MessagesSquare } from "lucide-react";
import { useEffect, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { CONSULTATION_ACTOR_LABEL } from "@/lib/consultation";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { getAdminConsultationMessages } from "@/services/consultation.service";
import type { AdminConsultationMessage } from "@/types/consultation";

type TranscriptState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; messages: AdminConsultationMessage[] };

// What was written during the consultation, read-only, shown only when
// the backend allows it (transcriptAvailable): past its time with no
// outcome, disputed or reported — the evidence for a decision (§7).
// Only this consultation's messages, not the pair's whole thread.
export function AdminTranscript({ slug }: { slug: string }) {
  const { t, locale } = useTranslation();
  const [state, setState] = useState<TranscriptState>({ status: "loading" });

  useEffect(() => {
    let ignore = false;
    getAdminConsultationMessages(slug)
      .then((messages) => !ignore && setState({ status: "ready", messages }))
      .catch(
        (err: unknown) =>
          !ignore &&
          setState({
            status: "error",
            message: getApiErrorMessage(err) || t("adminConsultations.transcriptError"),
          }),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" data-testid="admin-transcript">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessagesSquare className="size-5 text-primary" />
        {t("adminConsultations.transcript")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("adminConsultations.transcriptHint")}</p>
      <div className="mt-4">
        {state.status === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            {t("adminConsultations.loading")}
          </p>
        ) : state.status === "error" ? (
          <p className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="size-4" />
            {state.message}
          </p>
        ) : state.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("adminConsultations.transcriptEmpty")}</p>
        ) : (
          <ol className="space-y-3">
            {state.messages.map((message) => (
              <li
                key={message.id}
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                  message.sender === "lawyer"
                    ? "ml-auto bg-primary/10"
                    : message.sender === "client"
                      ? "bg-muted"
                      : "mx-auto bg-transparent text-center text-xs text-muted-foreground",
                )}
              >
                <p className="text-xs font-medium text-muted-foreground">
                  {t(CONSULTATION_ACTOR_LABEL[message.sender])} ·{" "}
                  {formatDateTime(message.createdAt, locale)}
                </p>
                <p className="mt-0.5 break-words whitespace-pre-line">{message.content}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
