"use client";

import {
  AlertCircle,
  Edit,
  Eye,
  FileText,
  Loader2,
  MoreHorizontal,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  ShieldAlert,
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
import {
  DocumentRelationsField,
  documentLabel,
  type DocumentRelationRow,
} from "@/components/document-relations-field";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterSelect } from "@/components/ui/filter-select";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as documentService from "@/services/document.service";
import type { Locale } from "@/store/locale-store";
import { useDocumentProcessingStore } from "@/store/document-processing-store";
import {
  isDocxMimeType,
  type DocumentIngestionStatus,
  type DocumentValidity,
  type DocumentValidityStatus,
  type LegalDocument,
} from "@/types/document";

const SEARCH_DEBOUNCE_MS = 500;

const STATUS_LABEL_KEY: Record<DocumentIngestionStatus, TranslationKey> = {
  pending: "adminDocuments.statusPending",
  processing: "adminDocuments.statusProcessing",
  completed: "adminDocuments.statusCompleted",
  failed: "adminDocuments.statusFailed",
  cancelled: "adminDocuments.statusCancelled",
};

// The processing status and file type used to share the same Badge color
// palette, making them look alike (pending/processing both "secondary",
// completed clashing red with PDF) — split into 2 separate color palettes
// so each column is visually distinguishable on its own.
const STATUS_VARIANT: Record<
  DocumentIngestionStatus,
  "outline" | "destructive"
> = {
  pending: "outline",
  processing: "outline",
  completed: "outline",
  failed: "destructive",
  cancelled: "outline",
};

const STATUS_CLASS: Partial<Record<DocumentIngestionStatus, string>> = {
  pending: "border-border bg-muted text-muted-foreground",
  processing:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  completed:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  cancelled:
    "border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300",
};

// Validity of the document (ai-upgrade-plan.md Phần 4, mục E) — see
// DocumentValidity.
const VALIDITY_LABEL_KEY: Record<DocumentValidityStatus, TranslationKey> = {
  in_force: "adminDocuments.validityInForce",
  expired: "adminDocuments.validityExpired",
  partially_expired: "adminDocuments.validityPartiallyExpired",
};

const VALIDITY_CLASS: Partial<Record<DocumentValidityStatus, string>> = {
  expired:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
  partially_expired:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
};

// The form keeps every field as a string ("" = empty) for the inputs.
type ValidityForm = {
  [K in keyof DocumentValidity]: K extends "validityStatus"
    ? DocumentValidityStatus
    : string;
};

const EMPTY_VALIDITY: ValidityForm = {
  documentNumber: "",
  issuedDate: "",
  effectiveDate: "",
  expiredDate: "",
  validityStatus: "in_force",
  replacedBy: "",
};

function validityFormOf(doc: LegalDocument): ValidityForm {
  return {
    documentNumber: doc.documentNumber ?? "",
    issuedDate: doc.issuedDate?.slice(0, 10) ?? "",
    effectiveDate: doc.effectiveDate?.slice(0, 10) ?? "",
    expiredDate: doc.expiredDate?.slice(0, 10) ?? "",
    validityStatus: doc.validityStatus ?? "in_force",
    replacedBy: doc.replacedBy ?? "",
  };
}

// Empty inputs become null, which clears the field on edit.
function validityPayloadOf(form: ValidityForm): DocumentValidity {
  return {
    documentNumber: form.documentNumber.trim() || null,
    issuedDate: form.issuedDate || null,
    effectiveDate: form.effectiveDate || null,
    expiredDate: form.expiredDate || null,
    validityStatus: form.validityStatus,
    replacedBy: form.replacedBy.trim() || null,
  };
}

function relationRowsOf(doc: LegalDocument): DocumentRelationRow[] {
  return [
    ...(doc.links?.replaces ?? []).map((document) => ({
      type: "replaces" as const,
      document,
    })),
    ...(doc.links?.amends ?? []).map((document) => ({
      type: "amends" as const,
      document,
    })),
  ];
}

// Shown under the title in the table: "Thay thế: X", "Bị sửa đổi, bổ sung
// bởi: Y"...
const LINK_LABEL_KEY = [
  ["replaces", "adminDocuments.linkReplaces"],
  ["amends", "adminDocuments.linkAmends"],
  ["replacedBy", "adminDocuments.linkReplacedBy"],
  ["amendedBy", "adminDocuments.linkAmendedBy"],
] as const satisfies readonly (readonly [
  keyof NonNullable<LegalDocument["links"]>,
  TranslationKey,
])[];

const FILE_TYPE_CLASS: Record<string, string> = {
  PDF: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
  DOCX: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300",
  TXT: "border-border bg-muted text-muted-foreground",
};

function getFileType(mimeType: string, originalFileName: string): string {
  if (mimeType.startsWith("application/pdf")) return "PDF";
  if (isDocxMimeType(mimeType)) return "DOCX";
  if (mimeType.startsWith("text/plain")) return "TXT";

  const extension = originalFileName.split(".").pop();
  return extension ? extension.toUpperCase() : "-";
}

function getFileTypeFromName(fileName: string): string {
  const extension = fileName.split(".").pop()?.toUpperCase();
  if (extension === "DOC") return "DOCX";
  return extension ?? "-";
}

const FILE_TYPE_OPTIONS = ["PDF", "DOCX", "TXT"] as const;

type StatusFilter = "all" | DocumentIngestionStatus;
type FileTypeFilter = "all" | (typeof FILE_TYPE_OPTIONS)[number];
type DeletedFilter = "all" | "active" | "deleted";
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

// Resizable columns: only the two free-text columns (title / original file
// name) get a drag handle — the rest are badges/dates with content that's
// already short and fixed-width, so resizing them wouldn't help.
type ResizableColumn = "title" | "originalFileName";
const COLUMN_WIDTHS_STORAGE_KEY = "admin-documents-column-widths";
const DEFAULT_COLUMN_WIDTHS: Record<ResizableColumn, number> = {
  title: 200,
  originalFileName: 200,
};

function readStoredColumnWidths(): Record<ResizableColumn, number> {
  if (typeof window === "undefined") return DEFAULT_COLUMN_WIDTHS;
  try {
    const raw = localStorage.getItem(COLUMN_WIDTHS_STORAGE_KEY);
    if (!raw) return DEFAULT_COLUMN_WIDTHS;
    const parsed = JSON.parse(raw);
    if (typeof parsed.title === "number" && typeof parsed.originalFileName === "number") {
      return parsed;
    }
    return DEFAULT_COLUMN_WIDTHS;
  } catch {
    // Ignore malformed/inaccessible storage — fall back to defaults.
    return DEFAULT_COLUMN_WIDTHS;
  }
}

function useResizableColumnWidths() {
  // Lazy initializer (not an effect) — avoids the flash of default widths
  // re-rendering into stored ones right after mount.
  const [widths, setWidths] = useState<Record<ResizableColumn, number>>(
    readStoredColumnWidths,
  );

  // Live update while dragging — no persistence here, mirrors every pixel
  // of mouse movement so it can't be throttled by a localStorage write.
  const setColumnWidth = useCallback((column: ResizableColumn, width: number) => {
    setWidths((prev) => ({ ...prev, [column]: width }));
  }, []);

  // Persist once the drag ends.
  const commitColumnWidth = useCallback((column: ResizableColumn, width: number) => {
    setWidths((prev) => {
      const next = { ...prev, [column]: width };
      try {
        localStorage.setItem(COLUMN_WIDTHS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Best-effort persistence only — a private window or blocked
        // storage just means the width resets next visit.
      }
      return next;
    });
  }, []);

  return [widths, setColumnWidth, commitColumnWidth] as const;
}

// Replaces the browser's default file input (ugly, not customizable) with
// a dedicated drop zone: click or drag-and-drop both work, previews the
// selected file's name/size colored by file type, matching the badge in
// the list table.
function DocumentFileDropzone({
  file,
  onFileChange,
  inputRef,
  disabled,
}: {
  file: File | null;
  onFileChange: (file: File | null) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [isDragActive, setIsDragActive] = useState(false);

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openPicker}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPicker();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragActive(true);
      }}
      onDragLeave={() => setIsDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragActive(false);
        if (disabled) return;
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) onFileChange(dropped);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/40 hover:bg-muted/40",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        ref={inputRef}
        id="file"
        type="file"
        accept=".pdf,.doc,.docx,.txt"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onFileChange(picked);
        }}
      />

      {file ? (
        <>
          <div
            className={cn(
              "flex w-full min-w-0 max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium",
              FILE_TYPE_CLASS[getFileTypeFromName(file.name)] ??
                "border-border bg-muted text-muted-foreground",
            )}
          >
            <FileText className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {formatSize(file.size)}
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFileChange(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="text-xs font-medium text-foreground underline underline-offset-2 hover:opacity-80"
          >
            {t("adminDocuments.dropzoneChangeFile")}
          </button>
        </>
      ) : (
        <>
          <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Upload className="size-5" />
          </div>
          <p className="text-sm font-medium">
            {t("adminDocuments.dropzoneHint")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("adminDocuments.dropzoneFormats")}
          </p>
        </>
      )}
    </div>
  );
}

export default function DocumentsManagementPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminDocuments.title")} · LegalMateVN Admin`);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilter>("all");
  const [deletedFilter, setDeletedFilter] = useState<DeletedFilter>("all");
  const [sort, setSort] = useState<SortState>(null);
  const [columnWidths, setColumnWidth, commitColumnWidth] =
    useResizableColumnWidths();
  const [mutationError, setMutationError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<LegalDocument | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const [validity, setValidity] = useState<ValidityForm>(EMPTY_VALIDITY);
  const [relations, setRelations] = useState<DocumentRelationRow[]>([]);
  const setValidityField = <K extends keyof ValidityForm>(
    field: K,
    value: ValidityForm[K],
  ) => setValidity((current) => ({ ...current, [field]: value }));
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // The real file upload % (axios onUploadProgress) — only covers the
  // upload step itself, the chunking/embedding afterward runs in the
  // background and is tracked via useDocumentProcessingStore (the global
  // widget in the admin layout), no longer kept in this page's own state
  // so navigating away doesn't lose it.
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  const [deletingDocument, setDeletingDocument] =
    useState<LegalDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingId, setViewingId] = useState<number | null>(null);

  const [restoringDocument, setRestoringDocument] =
    useState<LegalDocument | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const [purgingDocument, setPurgingDocument] =
    useState<LegalDocument | null>(null);
  const [isPurging, setIsPurging] = useState(false);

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
        deletedFilter: deletedFilter === "all" ? undefined : deletedFilter,
        sortBy: sort?.column,
        sortOrder: sort ? (sort.direction === "asc" ? "ASC" : "DESC") : undefined,
      }),
    deps: [normalizedSearch, statusFilter, fileTypeFilter, deletedFilter, sort],
  });

  // fetchDocuments's identity changes every time page/filter changes
  // (usePaginatedQuery creates a new refetch) — kept in a ref so the
  // callback passed to the store always calls the latest version instead
  // of the one bound at the moment tracking started (avoids fetching with
  // a stale page/filter if the user changes the filter while waiting for
  // processing).
  const fetchDocumentsRef = useRef(fetchDocuments);
  useEffect(() => {
    fetchDocumentsRef.current = fetchDocuments;
  }, [fetchDocuments]);

  const refetchOnSettled = useCallback(() => {
    void fetchDocumentsRef.current();
  }, []);

  // Self-heal: if this page gets loaded/refreshed while a document is
  // still "processing" (the global widget never tracked it, e.g. after an
  // F5), starts tracking it again as soon as it's seen in the freshly
  // fetched list. Once that document finishes processing, refetches the
  // table automatically instead of waiting for the user to reload
  // manually.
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
    setValidity(EMPTY_VALIDITY);
    setRelations([]);
    setFile(null);
    setFormError(null);
    setUploadPercent(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: LegalDocument) => {
    setEditingDocument(doc);
    setTitle(doc.title);
    setValidity(validityFormOf(doc));
    setRelations(relationRowsOf(doc));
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
    const relationInputs = relations.map((row) => ({
      documentId: row.document.id,
      type: row.type,
    }));

    try {
      if (editingDocument) {
        await documentService.updateDocument(editingDocument.id, {
          title,
          ...validityPayloadOf(validity),
          relations: relationInputs,
        });
      } else {
        if (!file) {
          setFormError(t("adminDocuments.selectFileError"));
          setIsSubmitting(false);
          return;
        }
        setUploadPercent(0);

        // This request now returns right after the backend saves the
        // file + creates the document (status "processing") — it no
        // longer waits for the AI service to finish chunking before
        // responding, so only the file upload % is meaningful here. The
        // processing part (chunking/embedding) runs in the background,
        // tracked via trackProcessingDocument() below instead of being
        // kept in the page's state.
        const uploadedDocument = await documentService.uploadDocument(
          {
            title,
            file,
            ...validityPayloadOf(validity),
            relations: relationInputs,
          },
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
    // DOCX has no built-in browser viewer engine (unlike PDF/TXT) — opens
    // a dedicated view page that renders it with docx-preview instead of
    // a presigned URL, which would just trigger a download.
    if (isDocxMimeType(doc.mimeType)) {
      window.open(
        `/admin/documents/${doc.id}/view`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }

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

  const handleViewNormalized = (doc: LegalDocument) => {
    window.open(
      `/admin/documents/${doc.id}/normalized`,
      "_blank",
      "noopener,noreferrer",
    );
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

  const handleConfirmRestore = async () => {
    if (!restoringDocument) return;
    setIsRestoring(true);
    try {
      const restoredDocument = await documentService.restoreDocument(
        restoringDocument.id,
      );
      trackProcessingDocument(
        restoredDocument.id,
        restoredDocument.title,
        refetchOnSettled,
      );
      setRestoringDocument(null);
      setMutationError(null);
      await fetchDocuments();
    } catch (err: unknown) {
      setMutationError(getApiErrorMessage(err) || t("adminDocuments.restoreError"));
    } finally {
      setIsRestoring(false);
    }
  };

  const handleConfirmPurge = async () => {
    if (!purgingDocument) return;
    setIsPurging(true);
    try {
      await documentService.permanentlyDeleteDocument(purgingDocument.id);
      setPurgingDocument(null);
      setMutationError(null);
      await fetchDocuments();
    } catch (err: unknown) {
      setMutationError(getApiErrorMessage(err) || t("adminDocuments.purgeError"));
    } finally {
      setIsPurging(false);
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
          {/* The form grew past the viewport once the validity section was
              added, cutting off the title and the footer buttons. Cap the
              dialog at the viewport height, keep header/footer fixed and let
              only the form body scroll. */}
          <DialogContent className="flex max-h-[min(90dvh,calc(100dvh-2rem))] flex-col sm:max-w-xl">
            <DialogHeader className="shrink-0 pr-8">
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
              // min-w-0 is required here specifically because DialogContent
              // (components/ui/dialog.tsx) is a CSS grid container — grid
              // items default to min-width: auto, meaning this <form> (a
              // direct grid child) would refuse to shrink below the
              // intrinsic width of its content. A long, non-wrapping
              // filename deep inside DocumentFileDropzone's truncate span
              // was that content, so the whole form (and the filename with
              // it) visually overflowed the dialog's bounds no matter how
              // much min-w-0/flex-1 was added further down — this is the
              // actual boundary that needed to allow shrinking.
              // min-h-0 + overflow-y-auto make this the scrolling region
              // inside the height-capped flex column; the negative margin /
              // padding pair keeps focus rings from being clipped.
              className="-mx-4 min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto px-4 py-1"
            >
              {!editingDocument && (
                // Only on the upload path (not the rename-only edit path,
                // which never touches content/ingestion) — content is
                // ingested with NO automated moderation, so retrieval will
                // surface and the AI will confidently answer from whatever
                // is in this file, right or wrong. The only safeguard is
                // the admin verifying the source before upload, so this
                // has to be seen every time, not just once/dismissible.
                <div className="flex gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300 text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">
                      {t("adminDocuments.sourceWarningTitle")}
                    </p>
                    <p className="mt-0.5">
                      {t("adminDocuments.sourceWarningBody")}
                    </p>
                  </div>
                </div>
              )}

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

              <fieldset className="space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">
                  {t("adminDocuments.validitySection")}
                </legend>
                <p className="text-xs text-muted-foreground">
                  {t("adminDocuments.validityHint")}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="documentNumber">
                      {t("adminDocuments.documentNumberLabel")}
                    </Label>
                    <Input
                      id="documentNumber"
                      maxLength={100}
                      value={validity.documentNumber}
                      onChange={(e) =>
                        setValidityField("documentNumber", e.target.value)
                      }
                      disabled={isSubmitting}
                      placeholder={t("adminDocuments.documentNumberPlaceholder")}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="validityStatus">
                      {t("adminDocuments.validityStatusLabel")}
                    </Label>
                    <Select
                      value={validity.validityStatus}
                      onValueChange={(value) =>
                        setValidityField(
                          "validityStatus",
                          value as DocumentValidityStatus,
                        )
                      }
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="validityStatus" className="w-full">
                        <SelectValue>
                          {t(VALIDITY_LABEL_KEY[validity.validityStatus])}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.keys(
                            VALIDITY_LABEL_KEY,
                          ) as DocumentValidityStatus[]
                        ).map((status) => (
                          <SelectItem key={status} value={status}>
                            {t(VALIDITY_LABEL_KEY[status])}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {(
                    [
                      ["issuedDate", "adminDocuments.issuedDateLabel"],
                      ["effectiveDate", "adminDocuments.effectiveDateLabel"],
                      ["expiredDate", "adminDocuments.expiredDateLabel"],
                    ] as const
                  ).map(([field, labelKey]) => (
                    <div key={field} className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={field}>{t(labelKey)}</Label>
                      <Input
                        id={field}
                        type="date"
                        value={validity[field]}
                        onChange={(e) =>
                          setValidityField(field, e.target.value)
                        }
                        disabled={isSubmitting}
                      />
                    </div>
                  ))}
                  <div className="space-y-1.5 sm:col-span-6">
                    <Label htmlFor="replacedBy">
                      {t("adminDocuments.replacedByLabel")}
                    </Label>
                    <Input
                      id="replacedBy"
                      maxLength={255}
                      value={validity.replacedBy}
                      onChange={(e) =>
                        setValidityField("replacedBy", e.target.value)
                      }
                      disabled={isSubmitting}
                      placeholder={t("adminDocuments.replacedByPlaceholder")}
                    />
                  </div>
                </div>
              </fieldset>

              <fieldset className="min-w-0 space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">
                  {t("adminDocuments.relationsSection")}
                </legend>
                <p className="text-xs text-muted-foreground">
                  {t("adminDocuments.relationsHint")}
                </p>
                <DocumentRelationsField
                  value={relations}
                  onChange={setRelations}
                  excludeId={editingDocument?.id}
                  disabled={isSubmitting}
                />
              </fieldset>

              {!editingDocument && (
                <div className="space-y-2">
                  <Label htmlFor="file">{t("adminDocuments.fileLabel")}</Label>
                  <DocumentFileDropzone
                    file={file}
                    onFileChange={setFile}
                    inputRef={fileInputRef}
                    disabled={isSubmitting}
                  />
                </div>
              )}
            </form>

            <DialogFooter className="shrink-0">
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

        <FilterSelect
          label={t("adminDocuments.deletedFilterLabel")}
          value={deletedFilter}
          onValueChange={(value) => setDeletedFilter(value as DeletedFilter)}
          options={[
            { value: "all", label: t("common.all") },
            { value: "active", label: t("adminDocuments.notDeletedOption") },
            { value: "deleted", label: t("adminDocuments.colDeleted") },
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
                style={{ width: columnWidths.title }}
                onResize={(width) => setColumnWidth("title", width)}
                onResizeEnd={(width) => commitColumnWidth("title", width)}
              />
              <SortableTableHead
                label={t("adminDocuments.colFileName")}
                sorted={
                  sort?.column === "originalFileName" ? sort.direction : false
                }
                onClick={() => handleSortClick("originalFileName")}
                style={{ width: columnWidths.originalFileName }}
                onResize={(width) => setColumnWidth("originalFileName", width)}
                onResizeEnd={(width) => commitColumnWidth("originalFileName", width)}
              />
              <TableHead>{t("adminDocuments.colFileType")}</TableHead>
              <SortableTableHead
                label={t("adminDocuments.colSize")}
                sorted={sort?.column === "size" ? sort.direction : false}
                onClick={() => handleSortClick("size")}
              />
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead>{t("adminDocuments.colDeleted")}</TableHead>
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
                <TableCell colSpan={8} className="text-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                  {t("adminDocuments.loading")}
                </TableCell>
              </TableRow>
            ) : documents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-12 text-muted-foreground"
                >
                  {normalizedSearch ||
                  statusFilter !== "all" ||
                  fileTypeFilter !== "all" ||
                  deletedFilter !== "all"
                    ? t("adminDocuments.noSearchResults")
                    : t("adminDocuments.empty")}
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => {
                const fileType = getFileType(doc.mimeType, doc.originalFileName);

                return (
                  <TableRow
                    key={doc.id}
                    className={doc.isDeleted ? "opacity-60" : undefined}
                  >
                    <TableCell
                      className="truncate font-medium"
                      style={{ maxWidth: columnWidths.title }}
                      title={doc.title}
                    >
                      {doc.title}
                      {doc.validityStatus && VALIDITY_CLASS[doc.validityStatus] && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "ml-2 align-middle text-xs",
                            VALIDITY_CLASS[doc.validityStatus],
                          )}
                        >
                          {t(VALIDITY_LABEL_KEY[doc.validityStatus])}
                        </Badge>
                      )}
                      {LINK_LABEL_KEY.map(([key, labelKey]) => {
                        const linked = doc.links?.[key] ?? [];
                        if (linked.length === 0) return null;
                        const text = `${t(labelKey)}: ${linked
                          .map(documentLabel)
                          .join("; ")}`;
                        return (
                          <div
                            key={key}
                            className="truncate text-xs font-normal text-muted-foreground"
                            title={text}
                          >
                            {text}
                          </div>
                        );
                      })}
                    </TableCell>
                    <TableCell
                      className="truncate text-muted-foreground"
                      style={{ maxWidth: columnWidths.originalFileName }}
                      title={doc.originalFileName}
                    >
                      {doc.originalFileName}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={FILE_TYPE_CLASS[fileType]}
                      >
                        {fileType}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatSize(doc.size)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={STATUS_VARIANT[doc.ingestionStatus]}
                        className={STATUS_CLASS[doc.ingestionStatus]}
                      >
                        {t(STATUS_LABEL_KEY[doc.ingestionStatus])}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {doc.isDeleted ? (
                        <Badge variant="destructive">
                          {t("adminDocuments.colDeleted")}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{formatDate(doc.uploadedAt, locale)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!doc.isDeleted && (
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
                        )}

                        {!doc.isDeleted && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:bg-muted"
                            onClick={() => handleViewNormalized(doc)}
                            disabled={!doc.normalizedObjectKey}
                            title={
                              doc.normalizedObjectKey
                                ? t("adminDocuments.viewNormalizedAction")
                                : t("adminDocuments.normalizedNotReadyTooltip")
                            }
                            aria-label={t("adminDocuments.viewNormalizedAction")}
                          >
                            <ScrollText className="w-4 h-4" />
                          </Button>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:bg-muted"
                                title={t("adminDocuments.moreActions")}
                                aria-label={t("adminDocuments.moreActions")}
                              />
                            }
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-44">
                            {doc.isDeleted ? (
                              <>
                                <DropdownMenuItem
                                  onClick={() => setRestoringDocument(doc)}
                                >
                                  <RotateCcw />
                                  {t("adminDocuments.restoreAction")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setPurgingDocument(doc)}
                                >
                                  <Trash2 />
                                  {t("adminDocuments.purgeAction")}
                                </DropdownMenuItem>
                              </>
                            ) : (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleOpenEdit(doc)}
                                >
                                  <Edit />
                                  {t("adminDocuments.editAction")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeletingDocument(doc)}
                                >
                                  <Trash2 />
                                  {t("adminDocuments.deleteAction")}
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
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

      <AlertDialog
        open={!!restoringDocument}
        onOpenChange={(open) => !open && setRestoringDocument(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("adminDocuments.restoreDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminDocuments.restoreDialogPrefix")}{" "}
              <strong>{restoringDocument?.title}</strong>
              {t("adminDocuments.restoreDialogSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmRestore}
              disabled={isRestoring}
            >
              {isRestoring && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {t("adminDocuments.restoreAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!purgingDocument}
        onOpenChange={(open) => !open && setPurgingDocument(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("adminDocuments.purgeDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminDocuments.purgeDialogPrefix")}{" "}
              <strong>{purgingDocument?.title}</strong>
              {t("adminDocuments.purgeDialogSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmPurge}
              disabled={isPurging}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {isPurging && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {t("adminDocuments.purgeAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
