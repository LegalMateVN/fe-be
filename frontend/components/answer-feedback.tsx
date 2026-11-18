"use client";

import { Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import * as chatService from "@/services/chat.service";
import { useChatStore } from "@/store/chat-store";
import type {
  FeedbackRating,
  FeedbackReasonCode,
  MessageFeedback,
} from "@/types/chat";

// Same limit as the backend's SetFeedbackDto.
const MAX_REASON_LENGTH = 1000;

const REASONS: { code: FeedbackReasonCode; label: TranslationKey }[] = [
  { code: "wrong", label: "chat.feedbackReasonWrong" },
  { code: "outdated", label: "chat.feedbackReasonOutdated" },
  { code: "incomplete", label: "chat.feedbackReasonIncomplete" },
  { code: "off_topic", label: "chat.feedbackReasonOffTopic" },
  { code: "hard_to_read", label: "chat.feedbackReasonHardToRead" },
  { code: "other", label: "chat.feedbackReasonOther" },
];

// A saved answer has a Mongo ObjectId; one still streaming has a
// temporary client id and can't be rated yet.
export function canRateMessage(id: string | number): boolean {
  return typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
}

// 👍/👎 under an AI answer. Pressing the active button again clears it.
// 👎 is saved at once, then a short dialog asks (optionally) why.
export function AnswerFeedback({
  sessionId,
  messageId,
  feedback,
}: {
  sessionId: number;
  messageId: string;
  feedback: MessageFeedback | null | undefined;
}) {
  const { t } = useTranslation();
  const setLocal = useChatStore((state) => state.setMessageFeedback);
  const [askReason, setAskReason] = useState(false);
  const [reasonCode, setReasonCode] = useState<FeedbackReasonCode | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const current = feedback?.rating ?? null;

  // Optimistic: the button changes at once, and goes back if the call fails.
  const save = async (next: MessageFeedback | null) => {
    const previous = feedback ?? null;
    setLocal(sessionId, messageId, next);
    try {
      const stored = await chatService.setMessageFeedback(
        messageId,
        next?.rating ?? null,
        next?.reasonCode ?? null,
        next?.reason ?? null,
      );
      setLocal(sessionId, messageId, stored);
      return true;
    } catch (error) {
      logStoreError("setMessageFeedback", error);
      setLocal(sessionId, messageId, previous);
      return false;
    }
  };

  const rate = (rating: FeedbackRating) => {
    if (current === rating) {
      void save(null);
      return;
    }
    void save({ rating, reasonCode: null, reason: null });
    if (rating === "down") {
      setReasonCode(null);
      setReason("");
      setAskReason(true);
    }
  };

  const submitReason = async () => {
    if (!reasonCode && !reason.trim()) {
      setAskReason(false);
      return;
    }
    setIsSaving(true);
    const ok = await save({
      rating: "down",
      reasonCode,
      reason: reason.trim() || null,
    });
    setIsSaving(false);
    if (ok) setAskReason(false);
  };

  const buttonClass =
    "h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={t("chat.feedbackGood")}
        aria-pressed={current === "up"}
        className={`${buttonClass} ${current === "up" ? "text-primary" : ""}`}
        onClick={() => rate("up")}
      >
        <ThumbsUp
          className="w-3.5 h-3.5"
          fill={current === "up" ? "currentColor" : "none"}
        />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={t("chat.feedbackBad")}
        aria-pressed={current === "down"}
        className={`${buttonClass} ${current === "down" ? "text-destructive" : ""}`}
        onClick={() => rate("down")}
      >
        <ThumbsDown
          className="w-3.5 h-3.5"
          fill={current === "down" ? "currentColor" : "none"}
        />
      </Button>

      {askReason && (
        <Dialog
          open
          onOpenChange={(open) => !open && !isSaving && setAskReason(false)}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("chat.feedbackReasonTitle")}</DialogTitle>
              <DialogDescription>
                {t("chat.feedbackReasonDescription")}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              {REASONS.map(({ code, label }) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={reasonCode === code}
                  onClick={() =>
                    setReasonCode((selected) =>
                      selected === code ? null : code,
                    )
                  }
                  className={`rounded-full border px-3 py-1 text-xs sm:text-sm transition-colors ${
                    reasonCode === code
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {t(label)}
                </button>
              ))}
            </div>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={MAX_REASON_LENGTH}
              placeholder={t("chat.feedbackReasonPlaceholder")}
              className="min-h-20 text-sm"
            />
            <DialogFooter>
              <Button
                variant="outline"
                disabled={isSaving}
                onClick={() => setAskReason(false)}
              >
                {t("chat.feedbackSkip")}
              </Button>
              <Button disabled={isSaving} onClick={submitReason}>
                {isSaving && <Loader2 className="animate-spin" />}
                {t("chat.feedbackSend")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
