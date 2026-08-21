"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Edit,
  Eye,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getApiErrorMessage } from "@/lib/api-error";
import { stripDiacritics } from "@/lib/utils";
import * as documentService from "@/services/document.service";
import type { DocumentIngestionStatus, LegalDocument } from "@/types/document";

const STATUS_LABEL: Record<DocumentIngestionStatus, string> = {
  pending: "Chờ xử lý",
  processing: "Đang xử lý",
  completed: "Hoàn tất",
  failed: "Lỗi",
};

const STATUS_VARIANT: Record<
  DocumentIngestionStatus,
  "secondary" | "default" | "destructive"
> = {
  pending: "secondary",
  processing: "secondary",
  completed: "default",
  failed: "destructive",
};

type UploadProgressPhase = "uploading" | "processing" | "completed";

interface UploadProgressState {
  phase: UploadProgressPhase;
  percent: number;
  label: string;
}

const UPLOAD_PHASE_MAX_PERCENT = 60;
const PROCESSING_PHASE_START_PERCENT = 65;
const PROCESSING_PHASE_MAX_PERCENT = 95;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function DocumentsManagementPage() {
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<LegalDocument | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const processingTimerRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const completionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] =
    useState<UploadProgressState | null>(null);
  const [isUploadMinimized, setIsUploadMinimized] = useState(false);

  const [deletingDocument, setDeletingDocument] =
    useState<LegalDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingId, setViewingId] = useState<number | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await documentService.getDocuments();
      setDocuments(data);
      setError(null);
    } catch (err: unknown) {
      setError(
        getApiErrorMessage(err) || "Không thể tải danh sách tài liệu",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  // Tìm kiếm tương đối ở client, giống hệt cách làm ở sidebar session: bỏ
  // dấu cả 2 vế nên gõ "hinh su" vẫn khớp "Hình sự".
  const normalizedSearch = stripDiacritics(search.trim().toLowerCase());
  const filteredDocuments = normalizedSearch
    ? documents.filter((doc) =>
        [doc.title, doc.originalFileName].some((value) =>
          value ? stripDiacritics(value.toLowerCase()).includes(normalizedSearch) : false,
        ),
      )
    : documents;

  useEffect(() => {
    return () => {
      if (processingTimerRef.current) {
        clearInterval(processingTimerRef.current);
      }
      if (completionTimerRef.current) {
        clearTimeout(completionTimerRef.current);
      }
    };
  }, []);

  const clearProcessingTimer = () => {
    if (processingTimerRef.current) {
      clearInterval(processingTimerRef.current);
      processingTimerRef.current = null;
    }
  };

  const clearCompletionTimer = () => {
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
  };

  const startProcessingProgress = () => {
    clearProcessingTimer();
    setUploadProgress({
      phase: "processing",
      percent: PROCESSING_PHASE_START_PERCENT,
      label: "AI đang đọc tài liệu, chunking và tạo embedding...",
    });

    processingTimerRef.current = setInterval(() => {
      setUploadProgress((current) => {
        if (!current || current.phase !== "processing") {
          return current;
        }

        return {
          ...current,
          percent: Math.min(
            PROCESSING_PHASE_MAX_PERCENT,
            current.percent + 1,
          ),
        };
      });
    }, 1800);
  };

  const handleOpenUpload = () => {
    setEditingDocument(null);
    setTitle("");
    setFile(null);
    setFormError(null);
    setUploadProgress(null);
    setIsUploadMinimized(false);
    clearProcessingTimer();
    clearCompletionTimer();
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: LegalDocument) => {
    setEditingDocument(doc);
    setTitle(doc.title);
    setFile(null);
    setFormError(null);
    setUploadProgress(null);
    setIsUploadMinimized(false);
    clearProcessingTimer();
    clearCompletionTimer();
    setIsModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    setUploadProgress(null);
    setIsUploadMinimized(false);
    clearProcessingTimer();
    clearCompletionTimer();

    try {
      if (editingDocument) {
        await documentService.updateDocumentTitle(editingDocument.id, {
          title,
        });
      } else {
        if (!file) {
          setFormError("Vui lòng chọn một tệp để tải lên");
          setIsSubmitting(false);
          return;
        }
        setUploadProgress({
          phase: "uploading",
          percent: 0,
          label: "Đang tải tệp lên máy chủ...",
        });

        await documentService.uploadDocument(
          { title, file },
          {
            onUploadProgress: ({ percent }) => {
              if (percent === null) return;

              const uploadPercent = Math.min(
                UPLOAD_PHASE_MAX_PERCENT,
                Math.round((percent / 100) * UPLOAD_PHASE_MAX_PERCENT),
              );

              setUploadProgress({
                phase: "uploading",
                percent: uploadPercent,
                label: "Đang tải tệp lên máy chủ...",
              });

              if (percent >= 100) {
                startProcessingProgress();
              }
            },
          },
        );
      }

      clearProcessingTimer();
      setUploadProgress({
        phase: "completed",
        percent: 100,
        label: editingDocument
          ? "Cập nhật hoàn tất."
          : "Tải lên và xử lý tài liệu hoàn tất.",
      });
      setIsModalOpen(false);
      if (editingDocument) {
        setUploadProgress(null);
      } else {
        setIsUploadMinimized(true);
        completionTimerRef.current = setTimeout(() => {
          setIsUploadMinimized(false);
          setUploadProgress(null);
          completionTimerRef.current = null;
        }, 2500);
      }
      fetchDocuments();
    } catch (err: unknown) {
      clearProcessingTimer();
      setIsUploadMinimized(false);
      setUploadProgress(null);
      setIsModalOpen(true);
      setFormError(getApiErrorMessage(err) || "Thao tác thất bại");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleView = async (doc: LegalDocument) => {
    setViewingId(doc.id);
    try {
      const { url } = await documentService.getViewUrl(doc.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || "Không thể mở tài liệu");
    } finally {
      setViewingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDocument) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument(deletingDocument.id);
      setDeletingDocument(null);
      fetchDocuments();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || "Xóa thất bại");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (isSubmitting) return;

    setIsModalOpen(open);

    if (!open) {
      clearProcessingTimer();
      clearCompletionTimer();
      setUploadProgress(null);
      setIsUploadMinimized(false);
      setFormError(null);
    }
  };

  const handleMinimizeUpload = () => {
    if (!isSubmitting || !uploadProgress) return;

    setIsUploadMinimized(true);
    setIsModalOpen(false);
  };

  const handleRestoreUpload = () => {
    setIsUploadMinimized(false);
    setIsModalOpen(true);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Quản lý Tài liệu</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Tải lên, xem, sửa tên, xóa tài liệu luật (PDF, DOCX, TXT)
          </p>
        </div>
        <Dialog open={isModalOpen} onOpenChange={handleDialogOpenChange}>
          <DialogTrigger
            render={
              <Button onClick={handleOpenUpload} disabled={isSubmitting} />
            }
          >
            <Plus className="w-4 h-4 mr-2" /> Tải lên
          </DialogTrigger>
          <DialogContent>
            {isSubmitting && uploadProgress && !editingDocument && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-2 right-10"
                onClick={handleMinimizeUpload}
                title="Thu nhỏ"
                aria-label="Thu nhỏ tiến trình tải lên"
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            )}
            <DialogHeader>
              <DialogTitle>
                {editingDocument ? "Sửa tên tài liệu" : "Tải lên tài liệu mới"}
              </DialogTitle>
              <DialogDescription>
                {editingDocument
                  ? "Chỉ có thể đổi tên hiển thị — muốn thay tệp thì tải lên tài liệu mới."
                  : "Chọn tệp PDF, DOCX hoặc TXT, tối đa 10MB."}
              </DialogDescription>
            </DialogHeader>

            <form
              id="document-form"
              onSubmit={handleSubmitForm}
              className="space-y-4"
            >
              {formError && (
                <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}

              {uploadProgress && (
                <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-foreground">
                      {uploadProgress.label}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {uploadProgress.percent}%
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadProgress.percent}
                    aria-label={uploadProgress.label}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                  {uploadProgress.phase === "processing" && (
                    <p className="text-xs text-muted-foreground">
                      File đã được gửi lên server. Bước này phụ thuộc độ dài tài
                      liệu, OCR, chunking và embedding nên có thể mất thêm một
                      lúc.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="title">Tên hiển thị</Label>
                <Input
                  id="title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Ví dụ: Bộ luật Dân sự 2015"
                />
              </div>

              {!editingDocument && (
                <div className="space-y-2">
                  <Label htmlFor="file">Tệp tài liệu</Label>
                  <Input
                    id="file"
                    ref={fileInputRef}
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.txt"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    disabled={isSubmitting}
                  />
                </div>
              )}
            </form>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                form="document-form"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4 mr-2" />
                )}
                {editingDocument ? "Cập nhật" : "Tải lên"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isUploadMinimized && uploadProgress && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-lg border bg-background p-4 shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                Tiến trình tải lên
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {uploadProgress.label}
              </p>
            </div>
            {isSubmitting && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleRestoreUpload}
                title="Phóng to"
                aria-label="Phóng to tiến trình tải lên"
              >
                <Maximize2 className="w-4 h-4" />
              </Button>
            )}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress.percent}
              aria-label={uploadProgress.label}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                style={{ width: `${uploadProgress.percent}%` }}
              />
            </div>
            <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">
              {uploadProgress.percent}%
            </span>
          </div>
        </div>
      )}

      <form onSubmit={(e) => e.preventDefault()} className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên tài liệu..."
          className="pl-9"
        />
      </form>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {error}
        </div>
      )}

      <div className="bg-card rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên tài liệu</TableHead>
              <TableHead>Kích thước</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Ngày tải lên</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                  Đang tải dữ liệu...
                </TableCell>
              </TableRow>
            ) : filteredDocuments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-12 text-muted-foreground"
                >
                  {normalizedSearch
                    ? "Không tìm thấy tài liệu phù hợp."
                    : "Chưa có tài liệu nào."}
                </TableCell>
              </TableRow>
            ) : (
              filteredDocuments.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">
                    <div>{doc.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {doc.originalFileName}
                    </div>
                  </TableCell>
                  <TableCell>{formatSize(doc.size)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[doc.ingestionStatus]}>
                      {STATUS_LABEL[doc.ingestionStatus]}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(doc.uploadedAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:bg-muted"
                      onClick={() => handleView(doc)}
                      disabled={viewingId === doc.id}
                      title="Xem tài liệu"
                      aria-label="Xem tài liệu"
                    >
                      {viewingId === doc.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-primary hover:bg-primary/10"
                      onClick={() => handleOpenEdit(doc)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10 ml-1"
                      onClick={() => setDeletingDocument(doc)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={!!deletingDocument}
        onOpenChange={(open) => !open && setDeletingDocument(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tài liệu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa tài liệu{" "}
              <strong>{deletingDocument?.title}</strong>? Hành động này không
              thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {isDeleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
