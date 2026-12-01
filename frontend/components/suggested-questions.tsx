"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import { getLegalTopics } from "@/services/legal-topic.service";
import type { LegalTopic } from "@/types/legal-topic";

// Short and generic on purpose: no article number or law name — the
// article title alone is distinctive enough for the AI's retrieval.
// "Tội ..." articles define an offence; everything else is a rule.
function topicQuestion(
  topic: LegalTopic,
  t: (key: TranslationKey) => string,
  locale: string,
): string {
  const isOffence = /^tội\s/i.test(topic.articleTitle);
  // Mid-sentence in Vietnamese ("Pháp luật quy định thế nào về xóa án
  // tích?"), so the title loses its capital; English quotes it as is.
  const title =
    isOffence || locale !== "vi"
      ? topic.articleTitle
      : topic.articleTitle.charAt(0).toLowerCase() + topic.articleTitle.slice(1);
  return interpolate(
    t(isOffence ? "suggestion.crimeQuestion" : "suggestion.question"),
    { title },
  );
}

// Suggested questions built from articles that really are in the AI's
// corpus (GET /legal-topics), so the assistant can always answer them.
// Renders nothing when there's no ingested document yet. Picking one sends
// it right away (onPick), it doesn't go through the composer.
//
// `questions` replaces the topics with a fixed list — a lawyer's assistant
// suggests questions about their own work (staff-ai-assistant.md §8).
export function SuggestedQuestions({
  questions,
  count = 4,
  title,
  onPick,
  disabled = false,
  size = "sm",
  columns = 1,
  className,
}: {
  questions?: string[];
  count?: number;
  title?: string;
  onPick: (question: string) => void;
  disabled?: boolean;
  size?: "sm" | "lg";
  columns?: 1 | 2;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const [topics, setTopics] = useState<LegalTopic[] | null>(null);

  useEffect(() => {
    if (questions) return;
    let cancelled = false;
    getLegalTopics(count)
      .then((result) => {
        if (!cancelled) setTopics(result);
      })
      .catch(() => {
        if (!cancelled) setTopics([]);
      });
    return () => {
      cancelled = true;
    };
  }, [count, questions]);

  const items = questions
    ? questions.map((question) => ({ key: question, question }))
    : (topics ?? []).map((topic) => ({
        key: `${topic.documentTitle}-${topic.article}`,
        question: topicQuestion(topic, t, locale),
      }));
  if (items.length === 0) return null;

  return (
    <div data-testid="suggested-questions" className={cn("space-y-2", className)}>
      {title && (
        <p
          className={cn(
            "font-medium text-muted-foreground",
            size === "lg" ? "text-sm font-semibold" : "text-sm",
          )}
        >
          {title}
        </p>
      )}
      <div
        className={cn(
          "grid gap-2",
          size === "lg" && "gap-3",
          columns === 2 && "sm:grid-cols-2",
        )}
      >
        {items.map(({ key, question }) => {
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className={cn(
                "group flex w-full items-center gap-3 border border-border bg-background text-left text-foreground transition-all hover:border-primary/40 hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
                size === "lg"
                  ? "rounded-2xl px-4 py-3.5 font-medium shadow-sm hover:shadow-md"
                  : "rounded-xl px-3 py-2.5",
              )}
            >
              <span className="min-w-0 flex-1 text-sm">{question}</span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
