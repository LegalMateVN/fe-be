"use client";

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
import React, { useCallback, useEffect, useRef, useState } from "react";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SortableTableHead } from "@/components/ui/sortable-table-head";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { stripDiacritics } from "@/lib/utils";
import * as documentService from "@/services/document.service";
import type { Locale } from "@/store/locale-store";
import type { DocumentIngestionStatus, LegalDocument } from "@/types/document";

const SEARCH_DEBOUNCE_MS = 500;

const STATUS_LABEL_KEY: Record<DocumentIngestionStatus, TranslationKey> = {
  pending: "adminDocuments.statusPending",
  processing: "adminDocuments.statusProcessing",
  completed: "adminDocuments.statusCompleted",
  failed: "adminDocuments.statusFailed",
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

function getFileType(mimeType: string, originalFileName: string): string {
  if (mimeType.startsWith("application/pdf")) return "PDF";
  if (
    mimeType.startsWith(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
  )
    return "DOCX";
  if (mimeType.startsWith("text/plain")) return "TXT";

  const extension = originalFileName.split(".").pop();
  return extension ? extension.toUpperCase() : "-";
}

const FILE_TYPE_OPTIONS = ["PDF", "DOCX", "TXT"] as const;

type StatusFilter = "all" | DocumentIngestionStatus;
type FileTypeFilter = "all" | (typeof FILE_TYPE_OPTIONS)[number];
type SortColumn = "title" | "size" | "uploadedAt";
type SortState = { column: SortColumn; direction: "asc" | "desc" } | null;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(locale === "en" ? "en-US" : "vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function DocumentsManagementPage() {
  const { t, locale } = useTranslation();
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilter>("all");
  const [sort, setSort] = useState<SortState>(null);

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
  const completionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
      setError(getApiErrorMessage(err) || t("adminDocuments.fetchError"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  // Tìm kiếm tương đối ở client, giống hệt cách làm ở sidebar session: bỏ
  // dấu cả 2 vế nên gõ "hinh su" vẫn khớp "Hình sự".
  const normalizedSearch = stripDiacritics(
    debouncedSearch.trim().toLowerCase(),
  );
  const searchedDocuments = normalizedSearch
    ? documents.filter((doc) =>
        [doc.title, doc.originalFileName].some((value) =>
          value
            ? stripDiacritics(value.toLowerCase()).includes(normalizedSearch)
            : false,
        ),
      )
    : documents;

  const statusFilteredDocuments =
    statusFilter === "all"
      ? searchedDocuments
      : searchedDocuments.filter((doc) => doc.ingestionStatus === statusFilter);

  const fileTypeFilteredDocuments =
    fileTypeFilter === "all"
      ? statusFilteredDocuments
      : statusFilteredDocuments.filter(
          (doc) =>
            getFileType(doc.mimeType, doc.originalFileName) === fileTypeFilter,
        );

  const filteredDocuments = sort
    ? [...fileTypeFilteredDocuments].sort((a, b) => {
        let comparison = 0;
        if (sort.column === "title") {
          comparison = a.title.localeCompare(
            b.title,
            locale === "en" ? "en" : "vi",
            {
              sensitivity: "base",
            },
          );
        } else if (sort.column === "size") {
          comparison = a.size - b.size;
        } else {
          comparison =
            new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
        }
        return sort.direction === "asc" ? comparison : -comparison;
      })
    : fileTypeFilteredDocuments;

  const handleSortClick = (column: SortColumn) => {
    setSort((current) => {
      if (!current || current.column !== column)
        return { column, direction: "asc" };
      if (current.direction === "asc") return { column, direction: "desc" };
      return null;
    });
  };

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
      label: t("adminDocuments.processingLabel"),
    });

    processingTimerRef.current = setInterval(() => {
      setUploadProgress((current) => {
        if (!current || current.phase !== "processing") {
          return current;
        }

        return {
          ...current,
          percent: Math.min(PROCESSING_PHASE_MAX_PERCENT, current.percent + 1),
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
          setFormError(t("adminDocuments.selectFileError"));
          setIsSubmitting(false);
          return;
        }
        setUploadProgress({
          phase: "uploading",
          percent: 0,
          label: t("adminDocuments.uploadingLabel"),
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
                label: t("adminDocuments.uploadingLabel"),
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
          ? t("adminDocuments.updateCompleteLabel")
          : t("adminDocuments.uploadCompleteLabel"),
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
      setFormError(getApiErrorMessage(err) || t("adminDocuments.actionFailed"));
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
      setError(getApiErrorMessage(err) || t("adminDocuments.openError"));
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
      setError(getApiErrorMessage(err) || t("adminDocuments.deleteError"));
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
          <h1 className="text-2xl font-bold">{t("adminDocuments.title")}</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {t("adminDocuments.subtitle")}
          </p>
        </div>
        <Dialog open={isModalOpen} onOpenChange={handleDialogOpenChange}>
          <DialogTrigger
            render={
              <Button onClick={handleOpenUpload} disabled={isSubmitting} />
            }
          >
            <Plus className="w-4 h-4 mr-2" /> {t("adminDocuments.uploadButton")}
          </DialogTrigger>
          <DialogContent>
            {isSubmitting && uploadProgress && !editingDocument && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-2 right-10"
                onClick={handleMinimizeUpload}
                title={t("adminDocuments.minimize")}
                aria-label={t("adminDocuments.minimizeAria")}
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            )}
            <DialogHeader>
              <DialogTitle>
                {editingDocument
                  ? t("adminDocuments.editTitle")
                  : t("adminDocuments.uploadTitle")}
              </DialogTitle>
              <DialogDescription>
                {editingDocument
                  ? t("adminDocuments.editDescription")
                  : t("adminDocuments.uploadDescription")}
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
                      {t("adminDocuments.processingHint")}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="title">
                  {t("adminDocuments.displayNameLabel")}
                </Label>
                <Input
                  id="title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isSubmitting}
                  placeholder={t("adminDocuments.titlePlaceholder")}
                />
              </div>

              {!editingDocument && (
                <div className="space-y-2">
                  <Label htmlFor="file">{t("adminDocuments.fileLabel")}</Label>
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
                {t("common.cancel")}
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
                {editingDocument
                  ? t("adminDocuments.updateButton")
                  : t("adminDocuments.uploadButton")}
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
                {t("adminDocuments.uploadProgressLabel")}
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
                title={t("adminDocuments.maximize")}
                aria-label={t("adminDocuments.maximizeAria")}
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

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="relative max-w-sm flex-1 min-w-55"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adminDocuments.searchPlaceholder")}
            className="pl-9"
          />
        </form>

        <FilterSelect
          label={t("adminDocuments.statusFilterLabel")}
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          options={[
            { value: "all", label: t("common.all") },
            ...(Object.keys(STATUS_LABEL_KEY) as DocumentIngestionStatus[]).map(
              (status) => ({
                value: status,
                label: t(STATUS_LABEL_KEY[status]),
              }),
            ),
          ]}
        />

        <FilterSelect
          label={t("adminDocuments.fileTypeFilterLabel")}
          value={fileTypeFilter}
          onValueChange={(value) => setFileTypeFilter(value as FileTypeFilter)}
          options={[
            { value: "all", label: t("common.all") },
            ...FILE_TYPE_OPTIONS.map((fileType) => ({
              value: fileType,
              label: fileType,
            })),
          ]}
        />
      </div>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {error}
        </div>
      )}

      <div className="bg-card rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label={t("adminDocuments.colTitle")}
                sorted={sort?.column === "title" ? sort.direction : false}
                onClick={() => handleSortClick("title")}
              />
              <TableHead>{t("adminDocuments.colFileType")}</TableHead>
              <SortableTableHead
                label={t("adminDocuments.colSize")}
                sorted={sort?.column === "size" ? sort.direction : false}
                onClick={() => handleSortClick("size")}
              />
              <TableHead>{t("common.statusLabel")}</TableHead>
              <SortableTableHead
                label={t("adminDocuments.colUploadedAt")}
                sorted={sort?.column === "uploadedAt" ? sort.direction : false}
                onClick={() => handleSortClick("uploadedAt")}
              />
              <TableHead className="text-right">
                {t("common.actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                  {t("adminDocuments.loading")}
                </TableCell>
              </TableRow>
            ) : filteredDocuments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center py-12 text-muted-foreground"
                >
                  {normalizedSearch ||
                  statusFilter !== "all" ||
                  fileTypeFilter !== "all"
                    ? t("adminDocuments.noSearchResults")
                    : t("adminDocuments.empty")}
                </TableCell>
              </TableRow>
            ) : (
              filteredDocuments.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {getFileType(doc.mimeType, doc.originalFileName)}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatSize(doc.size)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[doc.ingestionStatus]}>
                      {t(STATUS_LABEL_KEY[doc.ingestionStatus])}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(doc.uploadedAt, locale)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:bg-muted"
                      onClick={() => handleView(doc)}
                      disabled={viewingId === doc.id}
                      title={t("adminDocuments.viewTitle")}
                      aria-label={t("adminDocuments.viewTitle")}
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
            <AlertDialogTitle>
              {t("adminDocuments.deleteDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminDocuments.deleteDialogPrefix")}{" "}
              <strong>{deletingDocument?.title}</strong>
              {t("adminDocuments.deleteDialogSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {isDeleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {t("adminDocuments.deleteAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
