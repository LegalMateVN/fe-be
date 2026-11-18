"use client";

import { AlertCircle, Check, Copy, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { useCallback, useState } from "react";

import { Pagination } from "@/components/ui/pagination";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { getAdminChatFeedback } from "@/services/chat-feedback-admin.service";
import type { FeedbackRating, FeedbackReasonCode } from "@/types/chat";
import type { AdminChatFeedback, AdminChatFeedbackCounts } from "@/types/chat-feedback";

type Tab = FeedbackRating | "all";

const REASON_LABELS: Record<FeedbackReasonCode, TranslationKey> = {
  wrong: "chat.feedbackReasonWrong",
  outdated: "chat.feedbackReasonOutdated",
  incomplete: "chat.feedbackReasonIncomplete",
  off_topic: "chat.feedbackReasonOffTopic",
  hard_to_read: "chat.feedbackReasonHardToRead",
  other: "chat.feedbackReasonOther",
};

// Answers longer than this start folded.
const ANSWER_PREVIEW_CHARS = 600;
// "[[n]]" citation markers mean nothing outside the chat.
const CITATION_MARKER_RE = /\s?\[\[\d+\]\]/g;

// 👍/👎 users gave the AI's answers, 👎 first: the bad answers to read and
// turn into eval cases (ai/scripts/feedback_to_eval_cases.py). There is no
// admin view of a user's AI chat, so a row shows the question and answer
// itself, plus the AI request_id to trace the turn.
export default function AdminChatFeedbackPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminChatFeedback.title")} · LegalMateVN Admin`);
  const [tab, setTab] = useState<Tab>("down");
  const [counts, setCounts] = useState<AdminChatFeedbackCounts | null>(null);

  const queryFn = useCallback(
    async (params: { page: number; limit: number }) => {
      const result = await getAdminChatFeedback({
        ...params,
        rating: tab === "all" ? undefined : tab,
      });
      setCounts(result.counts);
      return result;
    },
    [tab],
  );
  const { items, meta, page, limit, setPage, isLoading, error } = usePaginatedQuery({
    queryFn,
    deps: [tab],
  });

  const tabs: { value: Tab; label: string }[] = [
    {
      value: "down",
      label: `${t("adminChatFeedback.tabDown")}${counts ? ` (${counts.down})` : ""}`,
    },
    {
      value: "up",
      label: `${t("adminChatFeedback.tabUp")}${counts ? ` (${counts.up})` : ""}`,
    },
    { value: "all", label: t("common.all") },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("adminChatFeedback.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("adminChatFeedback.subtitle")}</p>
      </div>

      <div role="tablist" className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              tab === item.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("adminChatFeedback.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("adminChatFeedback.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("adminChatFeedback.empty")}
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <FeedbackRow key={item.id} item={item} locale={locale} />
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <div className="mt-4">
          <Pagination
            page={page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={limit}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

function FeedbackRow({ item, locale }: { item: AdminChatFeedback; locale: "vi" | "en" }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const answer = (item.answer ?? "").replace(CITATION_MARKER_RE, "");
  const isLong = answer.length > ANSWER_PREVIEW_CHARS;
  const shownAnswer =
    isLong && !expanded ? `${answer.slice(0, ANSWER_PREVIEW_CHARS).trimEnd()}…` : answer;

  const copyRequestId = async () => {
    if (!item.requestId) return;
    try {
      await navigator.clipboard.writeText(item.requestId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the id is still visible to select by hand.
    }
  };

  return (
    <li data-testid="admin-chat-feedback" className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        {item.rating === "down" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
            <ThumbsDown className="size-3.5" />
            {t("chat.feedbackBad")}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            <ThumbsUp className="size-3.5" />
            {t("chat.feedbackGood")}
          </span>
        )}
        {item.reasonCode && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t(REASON_LABELS[item.reasonCode])}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {formatDateTime(item.updatedAt, locale)}
        </span>
      </div>

      {item.reason && (
        <p className="rounded-md border-l-2 border-destructive/50 bg-muted/40 px-3 py-2 text-sm whitespace-pre-line">
          {item.reason}
        </p>
      )}

      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t("adminChatFeedback.question")}
        </p>
        <p className="text-sm font-medium whitespace-pre-line">
          {item.question ?? t("adminChatFeedback.missing")}
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t("adminChatFeedback.answer")}
          {item.answerStatus && item.answerStatus !== "answered" && (
            <span className="ml-2 normal-case">({item.answerStatus})</span>
          )}
        </p>
        {item.answer === null ? (
          <p className="text-sm text-muted-foreground italic">{t("adminChatFeedback.missing")}</p>
        ) : (
          <p className="text-sm whitespace-pre-line text-foreground/90">{shownAnswer}</p>
        )}
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-primary hover:underline"
          >
            {t(expanded ? "adminChatFeedback.showLess" : "adminChatFeedback.showMore")}
          </button>
        )}
      </div>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>{item.user ? `${item.user.name} · ${item.user.email}` : "—"}</span>
        <span>·</span>
        <span>{interpolate(t("adminChatFeedback.session"), { id: item.sessionId })}</span>
        <span>·</span>
        <span className="inline-flex items-center gap-1">
          request_id:{" "}
          {item.requestId ? (
            <>
              <code className="rounded bg-muted px-1 py-0.5 font-mono">{item.requestId}</code>
              <button
                type="button"
                title={t("chat.copy")}
                onClick={copyRequestId}
                className="rounded p-0.5 hover:bg-muted hover:text-foreground"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </button>
            </>
          ) : (
            "—"
          )}
        </span>
      </p>
    </li>
  );
}
