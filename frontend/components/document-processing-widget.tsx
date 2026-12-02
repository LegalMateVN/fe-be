"use client";

import { AlertCircle, CheckCircle2, Loader2, Square, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  keepFloatingCornerOnScreen,
  useFloatingCorner,
} from "@/hooks/use-floating-corner";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as documentService from "@/services/document.service";
import { useChatWidgetStore } from "@/store/chat-widget-store";
import {
  useDocumentProcessingStore,
  type ProcessingDocument,
} from "@/store/document-processing-store";

// Mounted once in the admin layout (not inside the Documents page) — so
// ingest-progress tracking lives independently of whatever page is being
// viewed; switching to Users or clicking another document doesn't lose
// this widget. It stacks above the AI assistant's bubble, in that corner
// too, and under its open panel (z-40), which is what the admin is
// working in then; the assistant over the whole content area hides it.
// The cards belong to the bubble's floating group: dragging either moves
// both off the page they cover (hooks/use-floating-corner.ts).
export function DocumentProcessingWidget() {
  const items = useDocumentProcessingStore((state) => state.items);
  const dismiss = useDocumentProcessingStore((state) => state.dismiss);
  const assistantExpanded = useChatWidgetStore((state) => state.isExpanded);
  const dragProps = useFloatingCorner();

  const tasks = Object.values(items);

  // A new card makes the group taller: keep its top on screen when the
  // group was dragged up.
  useEffect(() => {
    if (tasks.length > 0) keepFloatingCornerOnScreen();
  }, [tasks.length]);

  if (tasks.length === 0 || assistantExpanded) {
    return null;
  }

  return (
    <div
      {...dragProps}
      data-testid="document-processing-widget"
      className="fixed right-4 bottom-[5.25rem] z-40 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:right-6 sm:bottom-[5.75rem]">
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} onDismiss={() => dismiss(task.id)} />
      ))}
    </div>
  );
}

function TaskCard({
  task,
  onDismiss,
}: {
  task: ProcessingDocument;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const [isCancelling, setIsCancelling] = useState(false);

  // Embedding finishing (processedChunks == totalChunks) doesn't mean
  // it's fully done yet — there's still a save-to-Postgres/Elasticsearch
  // step afterward, which can take a few more seconds for a large
  // document. This state is split out separately so a stuck-looking
  // "100%" isn't shown standing still.
  const isFinalizing =
    task.phase === "processing" &&
    task.totalChunks !== null &&
    task.processedChunks >= task.totalChunks;

  // totalChunks only appears once parsing is done (see
  // _store_parsed_document in ingestion_service.py) — still null means
  // it's still in the parse/OCR phase. A multi-page scanned PDF can take
  // a few minutes here, and previously there was nothing shown to
  // indicate how far along it was.
  const isOcrPhase =
    task.phase === "processing" &&
    task.totalChunks === null &&
    task.totalPages !== null;

  const percent =
    task.totalChunks && !isFinalizing
      ? Math.min(100, Math.round((task.processedChunks / task.totalChunks) * 100))
      : null;

  const ocrPercent = task.totalPages
    ? Math.min(100, Math.round((task.processedPages / task.totalPages) * 100))
    : null;

  // Cancelling is only a "request to cancel" — the AI service, actively
  // chunking/embedding, is where it actually stops, so right after
  // clicking, the task card still shows "Processing" until the next poll
  // sees ingestionStatus has become "cancelled". An error here (e.g. the
  // job just finished right before the cancel got through) doesn't need
  // a loud warning — the next poll will reflect the real final state on
  // its own.
  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      await documentService.cancelIngestion(task.id);
    } catch (err: unknown) {
      console.warn("Cancel ingestion failed:", getApiErrorMessage(err) ?? err);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="rounded-lg border bg-background p-4 shadow-lg">
      <div className="flex items-start gap-3">
        {task.phase === "processing" && (
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
        )}
        {task.phase === "completed" && (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        )}
        {(task.phase === "failed" || task.phase === "cancelled") && (
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
        )}

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {task.title}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {task.phase === "processing" &&
              (isFinalizing
                ? t("adminDocuments.finalizingLabel")
                : isOcrPhase
                  ? t("adminDocuments.ocrProgressLabel")
                  : t("adminDocuments.processingLabel"))}
            {task.phase === "completed" &&
              t("adminDocuments.uploadCompleteLabel")}
            {task.phase === "failed" &&
              (task.errorMessage || t("adminDocuments.processingFailedLabel"))}
            {task.phase === "cancelled" &&
              t("adminDocuments.processingCancelledLabel")}
          </p>
        </div>

        {task.phase === "processing" ? (
          // Hides the "Close" button while processing: dismiss() only
          // stops tracking on the client (the poll loop exits on its own
          // once the item is removed from the store), it doesn't cancel
          // the job on the server — so having both buttons side by side
          // would make it easy to mistakenly click "Close" thinking it
          // stops the job, when the job keeps running in the background
          // with tracking lost entirely. Only the Stop button remains,
          // clearly distinct from an X icon.
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={handleCancel}
            disabled={isCancelling}
            title={t("adminDocuments.cancelIngestionAction")}
            aria-label={t("adminDocuments.cancelIngestionAction")}
          >
            {isCancelling ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Square className="size-3.5 fill-current" />
            )}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={onDismiss}
            title={t("adminDocuments.dismissAria")}
            aria-label={t("adminDocuments.dismissAria")}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>

      {task.phase === "processing" &&
        (isOcrPhase && ocrPercent !== null ? (
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {task.processedPages}/{task.totalPages}{" "}
                {t("adminDocuments.pagesProcessedSuffix")}
              </span>
              <span className="tabular-nums">{ocrPercent}%</span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={task.totalPages ?? 0}
              aria-valuenow={task.processedPages}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                style={{ width: `${ocrPercent}%` }}
              />
            </div>
          </div>
        ) : percent !== null ? (
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {task.processedChunks}/{task.totalChunks}{" "}
                {t("adminDocuments.chunksProcessedSuffix")}
              </span>
              <span className="tabular-nums">{percent}%</span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={task.totalChunks ?? 0}
              aria-valuenow={task.processedChunks}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        ) : (
          <div
            className="mt-3 h-1.5 w-full animate-pulse rounded-full bg-primary/60"
            role="progressbar"
            aria-label={
              isFinalizing
                ? t("adminDocuments.finalizingLabel")
                : t("adminDocuments.processingLabel")
            }
          />
        ))}
    </div>
  );
}
