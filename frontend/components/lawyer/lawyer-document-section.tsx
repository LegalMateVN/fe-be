"use client";

import { AlertCircle, Eye, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";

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
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_SIZE_BYTES,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPES,
  formatDate,
  formatFileSize,
  openSignedUrl,
  REQUIRED_DOCUMENT_TYPES,
} from "@/lib/lawyer";
import * as lawyerService from "@/services/lawyer.service";
import type {
  LawyerDocument,
  LawyerDocumentType,
  MyLawyerProfile,
} from "@/types/lawyer";

const ACCEPTED_MIME_TYPES = DOCUMENT_ACCEPT.split(",");

interface LawyerDocumentSectionProps {
  profile: MyLawyerProfile;
  // Upload/delete don't return the profile, but they change
  // missingRequirements — the page refetches it.
  onChanged: () => Promise<void>;
}

export function LawyerDocumentSection({
  profile,
  onChanged,
}: LawyerDocumentSectionProps) {
  const { t, locale } = useTranslation();
  const canManage = profile.permissions.canManageDocuments;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadType, setUploadType] = useState<LawyerDocumentType | null>(null);
  const [uploadingType, setUploadingType] = useState<LawyerDocumentType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<LawyerDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const pickFile = (type: LawyerDocumentType) => {
    setUploadType(type);
    setError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !uploadType) return;

    if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
      setError(t("lawyerDocuments.typeNotAllowed"));
      return;
    }
    if (file.size === 0) {
      setError(t("lawyerDocuments.empty"));
      return;
    }
    if (file.size > DOCUMENT_MAX_SIZE_BYTES) {
      setError(t("lawyerDocuments.tooLarge"));
      return;
    }

    setUploadingType(uploadType);
    try {
      await lawyerService.uploadDocument(uploadType, file);
      await onChanged();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerDocuments.uploadError"));
    } finally {
      setUploadingType(null);
    }
  };

  const handleView = async (doc: LawyerDocument) => {
    setError(null);
    try {
      await openSignedUrl(() => lawyerService.getDocumentViewUrl(doc.id));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerDocuments.viewError"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    setError(null);
    try {
      await lawyerService.deleteDocument(deleting.id);
      setDeleting(null);
      await onChanged();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerDocuments.deleteError"));
      setDeleting(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">{t("lawyerDocuments.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {canManage ? t("lawyerDocuments.subtitle") : t("lawyerDocuments.locked")}
        </p>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="hidden"
        data-testid="lawyer-document-input"
        onChange={handleFileChange}
      />

      <ul className="divide-y rounded-lg border">
        {DOCUMENT_TYPES.map((type) => {
          const documents = profile.documents.filter((doc) => doc.type === type);
          const isUploading = uploadingType === type;
          return (
            <li key={type} data-testid={`document-row-${type}`} className="p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t(DOCUMENT_TYPE_LABEL[type])}</span>
                  {REQUIRED_DOCUMENT_TYPES.includes(type) && (
                    <Badge variant="outline" className="text-[11px]">
                      {t("lawyerDocuments.required")}
                    </Badge>
                  )}
                </div>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => pickFile(type)}
                    disabled={uploadingType !== null}
                  >
                    {isUploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    {t("lawyerDocuments.uploadButton")}
                  </Button>
                )}
              </div>

              {documents.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center gap-2 rounded-md bg-muted/50 px-2.5 py-1.5 text-sm"
                    >
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate" title={doc.fileName}>
                        {doc.fileName}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatFileSize(doc.size)} · {formatDate(doc.createdAt, locale)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleView(doc)}
                        title={t("lawyerDocuments.viewTitle")}
                        aria-label={t("lawyerDocuments.viewTitle")}
                      >
                        <Eye className="size-4" />
                      </Button>
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleting(doc)}
                          title={t("lawyerDocuments.deleteTitle")}
                          aria-label={t("lawyerDocuments.deleteTitle")}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">{t("lawyerDocuments.formatHint")}</p>

      {profile.previousDocuments.length > 0 && (
        <div className="mt-4 border-t pt-4" data-testid="previous-documents">
          <p className="text-sm font-medium">{t("lawyerDocuments.previousTitle")}</p>
          <p className="mb-2 text-xs text-muted-foreground">
            {t("lawyerDocuments.previousHint")}
          </p>
          <ul className="space-y-1.5">
            {profile.previousDocuments.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center gap-2 rounded-md border border-dashed px-2.5 py-1.5 text-sm text-muted-foreground"
              >
                <FileText className="size-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{t(DOCUMENT_TYPE_LABEL[doc.type])}</p>
                  <p className="truncate text-xs" title={doc.fileName}>
                    {doc.fileName} · {t("lawyerDocuments.replacedOn")}{" "}
                    {formatDate(doc.supersededAt, locale)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleView(doc)}
                  title={t("lawyerDocuments.viewTitle")}
                  aria-label={t("lawyerDocuments.viewTitle")}
                >
                  <Eye className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("lawyerDocuments.deleteDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleting?.fileName}</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("lawyerDocuments.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
