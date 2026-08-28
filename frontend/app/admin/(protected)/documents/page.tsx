"use client";

import {
  AlertCircle,
  Edit,
  Eye,
  Loader2,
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
import { Pagination } from "@/components/ui/pagination";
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
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import * as documentService from "@/services/document.service";
import type { Locale } from "@/store/locale-store";
import { useDocumentProcessingStore } from "@/store/document-processing-store";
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
type SortColumn = "title" | "originalFileName" | "size" | "uploadedAt";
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
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilter>("all");
  const [sort, setSort] = useState<SortState>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<LegalDocument | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // % tải file lên thật (axios onUploadProgress) — chỉ còn đúng bước upload,
  // phần chunking/embedding sau đó chạy nền và được theo dõi qua
  // useDocumentProcessingStore (widget global ở admin layout), không còn
  // giữ trong state của trang này nữa nên chuyển trang không bị mất.
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  const [deletingDocument, setDeletingDocument] =
    useState<LegalDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingId, setViewingId] = useState<number | null>(null);

  const trackProcessingDocument = useDocumentProcessingStore(
    (state) => state.track,
  );

  const normalizedSearch = debouncedSearch.trim();

  const {
    items: documents,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error: fetchError,
    refetch: fetchDocuments,
  } = usePaginatedQuery<LegalDocument>({
    queryFn: ({ page, limit }) =>
      documentService.getDocuments({
        page,
        limit,
        search: normalizedSearch || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        fileType: fileTypeFilter === "all" ? undefined : fileTypeFilter,
        sortBy: sort?.column,
        sortOrder: sort ? (sort.direction === "asc" ? "ASC" : "DESC") : undefined,
      }),
    deps: [normalizedSearch, statusFilter, fileTypeFilter, sort],
  });

  // fetchDocuments đổi identity mỗi khi page/filter đổi (usePaginatedQuery
  // tạo refetch mới) — giữ trong ref để callback truyền cho store luôn gọi
  // đúng bản mới nhất thay vì bản đã bind lúc bắt đầu track (tránh fetch
  // nhầm trang/filter cũ nếu người dùng đổi filter trong lúc chờ xử lý).
  const fetchDocumentsRef = useRef(fetchDocuments);
  useEffect(() => {
    fetchDocumentsRef.current = fetchDocuments;
  }, [fetchDocuments]);

  const refetchOnSettled = useCallback(() => {
    void fetchDocumentsRef.current();
  }, []);

  // Self-heal: nếu trang này được load/refresh trong lúc 1 document đang
  // "processing" (widget global chưa từng track nó, ví dụ sau F5), bắt đầu
  // theo dõi lại ngay khi thấy trong danh sách vừa fetch. Khi document đó
  // xử lý xong, refetch bảng luôn thay vì chờ người dùng tự reload.
  useEffect(() => {
    documents
      .filter((doc) => doc.ingestionStatus === "processing")
      .forEach((doc) =>
        trackProcessingDocument(doc.id, doc.title, refetchOnSettled),
      );
  }, [documents, trackProcessingDocument, refetchOnSettled]);

  const error =
    mutationError ??
    (fetchError
      ? getApiErrorMessage(fetchError) || t("adminDocuments.fetchError")
      : null);

  const handleSortClick = (column: SortColumn) => {
    setSort((current) => {
      if (!current || current.column !== column)
        return { column, direction: "asc" };
      if (current.direction === "asc") return { column, direction: "desc" };
      return null;
    });
  };

  const handleOpenUpload = () => {
    setEditingDocument(null);
    setTitle("");
    setFile(null);
    setFormError(null);
    setUploadPercent(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: LegalDocument) => {
    setEditingDocument(doc);
    setTitle(doc.title);
    setFile(null);
    setFormError(null);
    setUploadPercent(null);
    setIsModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    setUploadPercent(null);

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
        setUploadPercent(0);

        // Request này giờ trả về ngay sau khi backend lưu file + tạo
        // document (status "processing") — không còn chờ AI service chunking
        // xong mới trả response, nên chỉ còn % tải file lên là có ý nghĩa ở
        // đây. Phần xử lý (chunking/embedding) chạy nền, theo dõi qua
        // trackProcessingDocument() bên dưới thay vì giữ trong state trang.
        const uploadedDocument = await documentService.uploadDocument(
          { title, file },
          {
            onUploadProgress: ({ percent }) => {
              if (percent !== null) setUploadPercent(percent);
            },
          },
        );

        trackProcessingDocument(
          uploadedDocument.id,
          uploadedDocument.title,
          refetchOnSettled,
        );
      }

      setIsModalOpen(false);
      setUploadPercent(null);
      setMutationError(null);
      await fetchDocuments();
    } catch (err: unknown) {
      setUploadPercent(null);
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
      setMutationError(null);
    } catch (err: unknown) {
      setMutationError(getApiErrorMessage(err) || t("adminDocuments.openError"));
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
      setMutationError(null);
      await fetchDocuments();
    } catch (err: unknown) {
      setMutationError(getApiErrorMessage(err) || t("adminDocuments.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (isSubmitting) return;

    setIsModalOpen(open);

    if (!open) {
      setUploadPercent(null);
      setFormError(null);
    }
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

              {uploadPercent !== null && (
                <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-foreground">
                      {t("adminDocuments.uploadingLabel")}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {uploadPercent}%
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadPercent}
                    aria-label={t("adminDocuments.uploadingLabel")}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                      style={{ width: `${uploadPercent}%` }}
                    />
                  </div>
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
              <SortableTableHead
                label={t("adminDocuments.colFileName")}
                sorted={
                  sort?.column === "originalFileName" ? sort.direction : false
                }
                onClick={() => handleSortClick("originalFileName")}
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
                <TableCell colSpan={7} className="text-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                  {t("adminDocuments.loading")}
                </TableCell>
              </TableRow>
            ) : documents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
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
              documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.title}</TableCell>
                  <TableCell
                    className="max-w-50 truncate text-muted-foreground"
                    title={doc.originalFileName}
                  >
                    {doc.originalFileName}
                  </TableCell>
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

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}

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
