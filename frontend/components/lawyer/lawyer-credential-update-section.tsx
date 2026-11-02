"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";

import { CredentialChangeSummary } from "@/components/lawyer/credential-change-summary";
import { ExperienceFormDialog } from "@/components/lawyer/experience-form-dialog";
import { ExperienceItem } from "@/components/lawyer/experience-item";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_SIZE_BYTES,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPES,
  formatDateTime,
  formatFileSize,
  openSignedUrl,
  REQUIREMENT_LABEL,
} from "@/lib/lawyer";
import * as lawyerService from "@/services/lawyer.service";
import type {
  LawyerDocument,
  LawyerDocumentType,
  LawyerExperience,
  LawyerExperiencePayload,
  MyLawyerProfile,
} from "@/types/lawyer";

const ACCEPTED_MIME_TYPES = DOCUMENT_ACCEPT.split(",");

interface LawyerCredentialUpdateSectionProps {
  profile: MyLawyerProfile;
  onChange: (profile: MyLawyerProfile) => void;
}

// An approved lawyer's way to change what the admin vouched for (license
// number, bar association, documents, education and work entries): a
// request that only takes effect once an admin approves it. Old documents
// and removed entries are kept after approval, never deleted.
export function LawyerCredentialUpdateSection({
  profile,
  onChange,
}: LawyerCredentialUpdateSectionProps) {
  const { t, locale } = useTranslation();
  const update = profile.credentialUpdate;
  const isDraft = update?.status === "draft";
  const isPending = update?.status === "pending";

  const [licenseNumber, setLicenseNumber] = useState(update?.proposed.licenseNumber ?? "");
  const [barAssociation, setBarAssociation] = useState(
    update?.proposed.barAssociation ?? "",
  );
  // Ticked immediately (optimistic), reverted if saving fails.
  const [replacedIds, setReplacedIds] = useState<Set<number>>(
    () => new Set(update?.supersededDocuments.map((doc) => doc.id)),
  );
  const [removedExperienceIds, setRemovedExperienceIds] = useState<Set<number>>(
    () => new Set(update?.supersededExperiences.map((item) => item.id)),
  );
  // undefined = dialog closed, null = proposing a new entry, an entry =
  // proposing a new version of it (the old one is removed on approval).
  const [proposing, setProposing] = useState<LawyerExperience | null | undefined>();
  const [uploadType, setUploadType] = useState<LawyerDocumentType>("license");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (profile.verificationStatus !== "approved") return null;

  const run = async (key: string, action: () => Promise<MyLawyerProfile>) => {
    setBusy(key);
    setError(null);
    try {
      onChange(await action());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("credentialUpdate.actionError"));
    } finally {
      setBusy(null);
    }
  };

  const fieldsDirty =
    isDraft &&
    ((licenseNumber.trim() || null) !== update.proposed.licenseNumber ||
      (barAssociation.trim() || null) !== update.proposed.barAssociation);

  const saveFields = () =>
    lawyerService.updateCredentialUpdate({
      licenseNumber: licenseNumber.trim() || null,
      barAssociation: barAssociation.trim() || null,
    });

  const toggleReplace = async (doc: LawyerDocument, replace: boolean) => {
    const previous = replacedIds;
    const next = new Set(previous);
    if (replace) next.add(doc.id);
    else next.delete(doc.id);
    setReplacedIds(next);
    setBusy(`replace-${doc.id}`);
    setError(null);
    try {
      onChange(
        await lawyerService.updateCredentialUpdate({
          supersedeDocumentIds: [...next],
        }),
      );
    } catch (err: unknown) {
      setReplacedIds(previous);
      setError(getApiErrorMessage(err) || t("credentialUpdate.actionError"));
    } finally {
      setBusy(null);
    }
  };

  const saveRemovedExperiences = (next: Set<number>) =>
    lawyerService.updateCredentialUpdate({ supersedeExperienceIds: [...next] });

  const toggleRemoveExperience = async (
    experience: LawyerExperience,
    remove: boolean,
  ) => {
    const previous = removedExperienceIds;
    const next = new Set(previous);
    if (remove) next.add(experience.id);
    else next.delete(experience.id);
    setRemovedExperienceIds(next);
    setBusy(`remove-experience-${experience.id}`);
    setError(null);
    try {
      onChange(await saveRemovedExperiences(next));
    } catch (err: unknown) {
      setRemovedExperienceIds(previous);
      setError(getApiErrorMessage(err) || t("credentialUpdate.actionError"));
    } finally {
      setBusy(null);
    }
  };

  // An edit proposes the new version, then marks the old entry for removal.
  const proposeExperience = async (payload: LawyerExperiencePayload) => {
    const added = await lawyerService.addCredentialUpdateExperience(payload);
    if (!proposing) return added;
    const next = new Set(removedExperienceIds).add(proposing.id);
    setRemovedExperienceIds(next);
    return saveRemovedExperiences(next);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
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
    void run("upload", () =>
      lawyerService.uploadCredentialUpdateDocument(uploadType, file),
    );
  };

  // Unsaved field edits are saved first, so "Gửi duyệt" submits what's on
  // screen.
  const handleSubmit = () =>
    run("submit", async () => {
      if (fieldsDirty) await saveFields();
      return lawyerService.submitCredentialUpdate();
    });

  const viewDocument = async (doc: LawyerDocument) => {
    setError(null);
    try {
      await openSignedUrl(() => lawyerService.getDocumentViewUrl(doc.id));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerDocuments.viewError"));
    }
  };

  const canSubmit =
    isDraft &&
    (update.hasChanges || fieldsDirty) &&
    update.missingRequirements.length === 0;

  return (
    <section
      data-testid="credential-update-section"
      className="rounded-lg border bg-card p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">{t("credentialUpdate.title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("credentialUpdate.subtitle")}
          </p>
        </div>
        {profile.permissions.canRequestCredentialUpdate && (
          <Button
            variant="outline"
            onClick={() => run("start", lawyerService.startCredentialUpdate)}
            disabled={busy !== null}
            className="h-10 shrink-0"
          >
            {busy === "start" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FilePlus2 className="size-4" />
            )}
            {t("credentialUpdate.startButton")}
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {update?.status === "rejected" && (
        <div className="flex gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <XCircle className="mt-0.5 size-4 shrink-0" />
          <p>
            {t("credentialUpdate.lastRejected")} {update.reason}
          </p>
        </div>
      )}

      {update?.status === "approved" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0" />
            {t("credentialUpdate.lastApproved")}{" "}
            {formatDateTime(update.reviewedAt, locale)}
          </div>
          <CredentialChangeSummary update={update} onViewDocument={viewDocument} />
        </div>
      )}

      {isPending && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
            <Clock className="size-4 shrink-0" />
            {t("credentialUpdate.pendingNotice")}{" "}
            {formatDateTime(update.submittedAt, locale)}
          </div>
          <CredentialChangeSummary update={update} onViewDocument={viewDocument} />
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => setShowCancel(true)}
              disabled={busy !== null}
            >
              {t("credentialUpdate.cancelButton")}
            </Button>
          </div>
        </div>
      )}

      {isDraft && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="update-license-number">
                {t("credentialUpdate.newLicenseNumber")}
              </Label>
              <Input
                id="update-license-number"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                maxLength={50}
                disabled={busy !== null}
              />
              <p className="text-xs text-muted-foreground">
                {t("credentialUpdate.current")}: {profile.licenseNumber}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="update-bar-association">
                {t("credentialUpdate.newBarAssociation")}
              </Label>
              <Input
                id="update-bar-association"
                value={barAssociation}
                onChange={(e) => setBarAssociation(e.target.value)}
                maxLength={150}
                disabled={busy !== null}
              />
              <p className="text-xs text-muted-foreground">
                {t("credentialUpdate.current")}: {profile.barAssociation}
              </p>
            </div>
          </div>
          {fieldsDirty && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => run("fields", saveFields)}
                disabled={busy !== null}
              >
                {busy === "fields" && <Loader2 className="size-3.5 animate-spin" />}
                {t("credentialUpdate.saveFields")}
              </Button>
            </div>
          )}

          <div data-testid="credential-update-experiences">
            <p className="mb-1 text-sm font-medium">
              {t("credentialUpdate.currentExperiences")}
            </p>
            <p className="mb-2 text-xs text-muted-foreground">
              {t("credentialUpdate.experienceHint")}
            </p>
            {profile.experiences.length > 0 && (
              <ul className="mb-2 space-y-1.5">
                {profile.experiences.map((experience) => (
                  <li
                    key={experience.id}
                    className="flex items-start gap-3 rounded-md border px-2.5 py-2 text-sm"
                  >
                    <ExperienceItem experience={experience} />
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setProposing(experience)}
                        disabled={busy !== null || removedExperienceIds.has(experience.id)}
                        title={t("lawyerExperience.editTitle")}
                        aria-label={t("lawyerExperience.editTitle")}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          className="size-4 rounded border-border"
                          checked={removedExperienceIds.has(experience.id)}
                          onChange={(e) =>
                            void toggleRemoveExperience(experience, e.target.checked)
                          }
                          disabled={busy !== null}
                        />
                        {t("credentialUpdate.removeLabel")}
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {update.newExperiences.length > 0 && (
              <ul className="mb-2 space-y-1.5">
                {update.newExperiences.map((experience) => (
                  <li
                    key={experience.id}
                    className="flex items-start gap-3 rounded-md bg-muted/50 px-2.5 py-2 text-sm"
                  >
                    <ExperienceItem experience={experience} />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() =>
                        run(`delete-experience-${experience.id}`, () =>
                          lawyerService.deleteCredentialUpdateExperience(experience.id),
                        )
                      }
                      disabled={busy !== null}
                      title={t("lawyerExperience.deleteTitle")}
                      aria-label={t("lawyerExperience.deleteTitle")}
                      className="shrink-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="outline"
              onClick={() => setProposing(null)}
              disabled={busy !== null}
            >
              <Plus className="size-4" />
              {t("credentialUpdate.addExperience")}
            </Button>
          </div>

          <div>
            <p className="mb-1 text-sm font-medium">
              {t("credentialUpdate.currentDocuments")}
            </p>
            <p className="mb-2 text-xs text-muted-foreground">
              {t("credentialUpdate.replaceHint")}
            </p>
            <ul className="space-y-1.5">
              {profile.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm"
                >
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{t(DOCUMENT_TYPE_LABEL[doc.type])}</p>
                    <p className="truncate text-xs text-muted-foreground" title={doc.fileName}>
                      {doc.fileName}
                    </p>
                  </div>
                  <label className="flex shrink-0 items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-border"
                      checked={replacedIds.has(doc.id)}
                      onChange={(e) => void toggleReplace(doc, e.target.checked)}
                      disabled={busy !== null}
                    />
                    {t("credentialUpdate.replaceLabel")}
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">{t("credentialUpdate.newDocuments")}</p>
            {update.newDocuments.length > 0 && (
              <ul className="mb-2 space-y-1.5">
                {update.newDocuments.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center gap-2 rounded-md bg-muted/50 px-2.5 py-1.5 text-sm"
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t(DOCUMENT_TYPE_LABEL[doc.type])}</p>
                      <p className="truncate text-xs text-muted-foreground" title={doc.fileName}>
                        {doc.fileName} · {formatFileSize(doc.size)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() =>
                        run(`delete-${doc.id}`, () =>
                          lawyerService.deleteCredentialUpdateDocument(doc.id),
                        )
                      }
                      disabled={busy !== null}
                      title={t("lawyerDocuments.deleteTitle")}
                      aria-label={t("lawyerDocuments.deleteTitle")}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={uploadType}
                onValueChange={(value) => value && setUploadType(value as LawyerDocumentType)}
                disabled={busy !== null}
              >
                <SelectTrigger className="w-52" aria-label={t("credentialUpdate.documentType")}>
                  <SelectValue>{t(DOCUMENT_TYPE_LABEL[uploadType])}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(DOCUMENT_TYPE_LABEL[type])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy !== null}
              >
                {busy === "upload" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" />
                )}
                {t("credentialUpdate.uploadNew")}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept={DOCUMENT_ACCEPT}
                className="hidden"
                data-testid="credential-update-file-input"
                onChange={handleFileChange}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t("lawyerDocuments.formatHint")}</p>
          </div>

          {update.missingRequirements.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              {t("credentialUpdate.wouldMiss")}{" "}
              {update.missingRequirements
                .map((requirement) => t(REQUIREMENT_LABEL[requirement]))
                .join(", ")}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setShowCancel(true)}
              disabled={busy !== null}
            >
              {t("credentialUpdate.cancelButton")}
            </Button>
            <Button onClick={handleSubmit} disabled={busy !== null || !canSubmit}>
              {busy === "submit" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {t("credentialUpdate.submitButton")}
            </Button>
          </div>
        </div>
      )}

      {proposing !== undefined && (
        <ExperienceFormDialog
          experience={proposing}
          title={
            proposing
              ? t("credentialUpdate.editExperienceTitle")
              : t("lawyerExperience.addTitle")
          }
          description={t("credentialUpdate.experienceDialogDescription")}
          onSave={proposeExperience}
          onSaved={onChange}
          onClose={() => setProposing(undefined)}
        />
      )}

      <AlertDialog open={showCancel} onOpenChange={setShowCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("credentialUpdate.cancelDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("credentialUpdate.cancelDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.back")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowCancel(false);
                void run("cancel", lawyerService.cancelCredentialUpdate);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t("credentialUpdate.cancelConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
