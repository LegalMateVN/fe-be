"use client";

import { AlertCircle, CheckCircle2, Loader2, Square, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as documentService from "@/services/document.service";
import {
  useDocumentProcessingStore,
  type ProcessingDocument,
} from "@/store/document-processing-store";

// Mount 1 lần ở layout admin (không phải trong page Documents) — nhờ đó
// việc theo dõi tiến trình ingest sống độc lập với trang đang xem, chuyển
// qua Users hay bấm vào document khác đều không làm mất widget này.
export function DocumentProcessingWidget() {
  const items = useDocumentProcessingStore((state) => state.items);
  const dismiss = useDocumentProcessingStore((state) => state.dismiss);

  const tasks = Object.values(items);

  if (tasks.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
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

  // Embedding xong (processedChunks == totalChunks) không có nghĩa là đã
  // xong hẳn — vẫn còn bước lưu vào Postgres/Elasticsearch phía sau, có thể
  // mất thêm vài giây với tài liệu lớn. Tách riêng trạng thái này ra để
  // không hiện "100%" đứng yên trông như bị treo.
  const isFinalizing =
    task.phase === "processing" &&
    task.totalChunks !== null &&
    task.processedChunks >= task.totalChunks;

  // totalChunks chỉ xuất hiện sau khi parse xong (xem
  // _store_parsed_document trong ingestion_service.py) — còn null nghĩa là
  // vẫn đang ở pha parse/OCR. PDF scan nhiều trang có thể mất vài phút ở
  // đây mà trước đây không có gì hiện cho biết đang chạy tới đâu.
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

  // Hủy chỉ là "xin hủy" — AI service đang chunking/embedding phía nó mới
  // là nơi thật sự dừng, nên bấm xong task card vẫn hiện "Đang xử lý" tới
  // khi vòng poll kế tiếp thấy ingestionStatus đã chuyển "cancelled". Lỗi ở
  // đây (vd job vừa xong trước khi kịp hủy) không cần báo ồn ào — poll tiếp
  // theo sẽ tự phản ánh đúng trạng thái cuối cùng.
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
          // Ẩn nút "Đóng" trong lúc đang xử lý: dismiss() chỉ dừng theo dõi ở
          // client (poll loop tự thoát khi item bị xoá khỏi store) chứ không
          // huỷ job phía server, nên nếu để cả 2 nút cạnh nhau người dùng dễ
          // bấm nhầm "Đóng" tưởng là dừng — job vẫn chạy ngầm mà mất luôn
          // theo dõi. Chỉ còn duy nhất nút Dừng, tách biệt hẳn khỏi hình chữ X.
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
