"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  FileText,
  Loader2,
  LockKeyhole,
  LockKeyholeOpen,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CredentialChangeSummary } from "@/components/lawyer/credential-change-summary";
import { ExperienceItem } from "@/components/lawyer/experience-item";
import { VerificationStatusBadge } from "@/components/lawyer/verification-status-badge";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarZoom } from "@/components/ui/avatar-zoom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  DOCUMENT_TYPE_LABEL,
  formatDateTime,
  formatFileSize,
  openSignedUrl,
  practiceAreaName,
  VERIFICATION_STATUS_BADGE_CLASS,
  VERIFICATION_STATUS_LABEL,
} from "@/lib/lawyer";
import * as lawyerAdminService from "@/services/lawyer-admin.service";
import * as userService from "@/services/user.service";
import type { LawyerAdminDetail, LawyerDocument } from "@/types/lawyer";

type DecisionTarget = "profile" | "credentialUpdate";

// Must match RejectLawyerDto on the backend.
const REJECT_REASON_MIN = 10;
const REJECT_REASON_MAX = 1000;

export default function LawyerReviewPage() {
  const params = useParams<{ id: string }>();
  const lawyerId = Number(params.id);
  const { t, locale } = useTranslation();

  const [lawyer, setLawyer] = useState<LawyerAdminDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // What the open approve/reject dialog decides: the first review of the
  // profile, or a credential update request. null = dialog closed.
  const [approveTarget, setApproveTarget] = useState<DecisionTarget | null>(null);
  const [rejectTarget, setRejectTarget] = useState<DecisionTarget | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectReasonError, setRejectReasonError] = useState<string | null>(null);
  const [isDeciding, setIsDeciding] = useState(false);
  // Fixed when the dialog opens, so its text doesn't flip while it closes
  // after the refetched profile changes isActive.
  const [lockAction, setLockAction] = useState<"lock" | "unlock" | null>(null);
  const [isTogglingLock, setIsTogglingLock] = useState(false);

  useDocumentTitle(
    lawyer ? `${lawyer.user.name} · LegalMateVN Admin` : undefined,
  );

  useEffect(() => {
    lawyerAdminService
      .getLawyer(lawyerId)
      .then((data) => {
        setLawyer(data);
        setLoadError(null);
      })
      .catch((err: unknown) =>
        setLoadError(getApiErrorMessage(err) || t("adminLawyerReview.loadError")),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lawyerId]);

  const handleApprove = async () => {
    if (!approveTarget) return;
    setIsDeciding(true);
    setActionError(null);
    try {
      setLawyer(
        approveTarget === "profile"
          ? await lawyerAdminService.approveLawyer(lawyerId)
          : await lawyerAdminService.approveCredentialUpdate(lawyerId),
      );
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("adminLawyerReview.approveError"));
    } finally {
      setIsDeciding(false);
      setApproveTarget(null);
    }
  };

  const openReject = (target: DecisionTarget) => {
    setRejectReason("");
    setRejectReasonError(null);
    setRejectTarget(target);
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = rejectReason.trim();
    if (reason.length < REJECT_REASON_MIN || reason.length > REJECT_REASON_MAX) {
      setRejectReasonError(t("adminLawyerReview.rejectReasonLength"));
      return;
    }
    setIsDeciding(true);
    setActionError(null);
    try {
      setLawyer(
        rejectTarget === "profile"
          ? await lawyerAdminService.rejectLawyer(lawyerId, reason)
          : await lawyerAdminService.rejectCredentialUpdate(lawyerId, reason),
      );
      setRejectTarget(null);
    } catch (err: unknown) {
      setRejectReasonError(
        getApiErrorMessage(err) || t("adminLawyerReview.rejectError"),
      );
    } finally {
      setIsDeciding(false);
    }
  };

  // Account lock (Users.isActive) is separate from the review status — the
  // same toggle as the Users page, offered here so the admin doesn't have
  // to look the lawyer up again (project description §3.4).
  const handleToggleLock = async () => {
    if (!lawyer || !lockAction) return;
    const lock = lockAction === "lock";
    setIsTogglingLock(true);
    setActionError(null);
    try {
      await userService.updateUser(lawyer.user.id, { isActive: !lock });
      setLockAction(null);
      setLawyer(await lawyerAdminService.getLawyer(lawyerId));
    } catch (err: unknown) {
      setActionError(
        getApiErrorMessage(err) ||
          t(lock ? "adminUsers.lockError" : "adminUsers.unlockError"),
      );
    } finally {
      setIsTogglingLock(false);
      setLockAction(null);
    }
  };

  const handleViewDocument = async (doc: LawyerDocument) => {
    setActionError(null);
    try {
      await openSignedUrl(() =>
        lawyerAdminService.getDocumentViewUrl(lawyerId, doc.id),
      );
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("lawyerDocuments.viewError"));
    }
  };

  const backLink = (
    <Link
      href="/admin/lawyers"
      className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-primary"
    >
      <ArrowLeft className="size-4" />
      {t("adminLawyerReview.back")}
    </Link>
  );

  if (loadError) {
    return (
      <div>
        {backLink}
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {loadError}
        </div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("adminLawyerReview.loading")}
      </div>
    );
  }

  const isPending = lawyer.verificationStatus === "pending";

  return (
    <div>
      {backLink}

      <div className="mb-5 flex flex-col gap-4 rounded-lg border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <AvatarZoom src={lawyer.user.avatarUrl} name={lawyer.user.name}>
            <Avatar className="size-12">
              {lawyer.user.avatarUrl && (
                <AvatarImage src={lawyer.user.avatarUrl} alt={lawyer.user.name} />
              )}
              <AvatarFallback className="bg-primary text-lg font-bold text-primary-foreground">
                {lawyer.user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </AvatarZoom>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold">{lawyer.user.name}</h1>
              <VerificationStatusBadge status={lawyer.verificationStatus} />
              {!lawyer.user.isActive && (
                <Badge variant="destructive">{t("common.statusLocked")}</Badge>
              )}
            </div>
            <p className="truncate text-sm text-muted-foreground">
              {lawyer.user.email} · {lawyer.user.phone}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setLockAction(lawyer.user.isActive ? "lock" : "unlock")}
            className="h-10"
          >
            {lawyer.user.isActive ? (
              <LockKeyhole className="size-4" />
            ) : (
              <LockKeyholeOpen className="size-4" />
            )}
            {lawyer.user.isActive
              ? t("adminUsers.lockActionTitle")
              : t("adminUsers.unlockActionTitle")}
          </Button>
          {isPending && (
            <>
              <Button
                variant="outline"
                onClick={() => openReject("profile")}
                className="h-10 border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-4" />
                {t("adminLawyerReview.rejectButton")}
              </Button>
              <Button
                onClick={() => setApproveTarget("profile")}
                className="h-10 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Check className="size-4" />
                {t("adminLawyerReview.approveButton")}
              </Button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {actionError}
        </div>
      )}

      {lawyer.credentialUpdate && (
        <section
          data-testid="admin-credential-update"
          className="mb-5 rounded-lg border border-amber-200 bg-card p-5 shadow-sm dark:border-amber-900/60"
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                {t("adminLawyerReview.credentialUpdateTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("adminLawyerReview.credentialUpdateSubtitle")}{" "}
                {formatDateTime(lawyer.credentialUpdate.submittedAt, locale)}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                onClick={() => openReject("credentialUpdate")}
                className="h-10 border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-4" />
                {t("adminLawyerReview.rejectButton")}
              </Button>
              <Button
                onClick={() => setApproveTarget("credentialUpdate")}
                className="h-10 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Check className="size-4" />
                {t("adminLawyerReview.approveUpdateButton")}
              </Button>
            </div>
          </div>
          <CredentialChangeSummary
            update={lawyer.credentialUpdate}
            onViewDocument={handleViewDocument}
          />
        </section>
      )}

      {/* How the lawyer has kept their bookings: what an admin weighs before
          approving an update or locking the account. A no-show is a
          consultation they never turned up to (no message, no call). */}
      <section
        data-testid="admin-lawyer-stats"
        className="mb-5 rounded-lg border bg-card p-5 shadow-sm"
      >
        <h2 className="mb-4 text-lg font-semibold">{t("adminLawyerReview.statsTitle")}</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <StatItem label={t("adminLawyerReview.statsRating")}>
            {lawyer.stats.reviewCount > 0
              ? `${lawyer.stats.avgRating.toFixed(1)} ★ (${lawyer.stats.reviewCount})`
              : "-"}
          </StatItem>
          <StatItem label={t("adminLawyerReview.statsCompleted")}>
            {lawyer.stats.completedCount}
          </StatItem>
          <StatItem label={t("adminLawyerReview.statsCancelled")}>
            {lawyer.stats.cancelCount}
          </StatItem>
          <StatItem
            label={t("adminLawyerReview.statsNoShow")}
            testId="admin-lawyer-no-shows"
            warn={lawyer.stats.noShowCount > 0}
          >
            {lawyer.stats.noShowCount}
          </StatItem>
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="space-y-5">
          <section className="rounded-lg border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">
              {t("lawyerProfile.title")}
            </h2>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <InfoRow label={t("lawyerProfile.licenseNumberLabel")}>
                <span className="font-mono">{lawyer.licenseNumber || "-"}</span>
              </InfoRow>
              <InfoRow label={t("lawyerProfile.barAssociationLabel")}>
                {lawyer.barAssociation || "-"}
              </InfoRow>
              <InfoRow label={t("lawyerProfile.yearsOfExperienceLabel")}>
                {lawyer.yearsOfExperience ?? "-"}
              </InfoRow>
              <InfoRow label={t("lawyerProfile.provinceLabel")}>
                {lawyer.province || "-"}
              </InfoRow>
              <InfoRow label={t("lawyerProfile.lawFirmLabel")}>
                {lawyer.lawFirm || "-"}
              </InfoRow>
              <InfoRow label={t("lawyerProfile.practiceAreasLabel")}>
                {lawyer.practiceAreas.length > 0
                  ? lawyer.practiceAreas
                      .map((area) => practiceAreaName(area, locale))
                      .join(", ")
                  : "-"}
              </InfoRow>
            </dl>
            <dl className="mt-4 border-t pt-4">
              <dt className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("lawyerProfile.bioLabel")}
              </dt>
              <dd className="whitespace-pre-line text-sm">{lawyer.bio || "-"}</dd>
            </dl>
          </section>

          <section className="rounded-lg border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">
              {t("lawyerExperience.title")}
            </h2>
            {lawyer.experiences.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("lawyerExperience.empty")}
              </p>
            ) : (
              <ul className="space-y-3">
                {lawyer.experiences.map((experience) => (
                  <li key={experience.id} className="flex items-start gap-3 text-sm">
                    <ExperienceItem experience={experience} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-lg border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">{t("lawyerDocuments.title")}</h2>
            {lawyer.documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("adminLawyerReview.noDocuments")}
              </p>
            ) : (
              <ul className="space-y-2">
                {lawyer.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{t(DOCUMENT_TYPE_LABEL[doc.type])}</p>
                      <p className="truncate text-xs text-muted-foreground" title={doc.fileName}>
                        {doc.fileName} · {formatFileSize(doc.size)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewDocument(doc)}
                    >
                      <Eye className="size-3.5" />
                      {t("adminLawyerReview.viewDocument")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {lawyer.previousDocuments.length > 0 && (
              <div className="mt-4 border-t pt-4" data-testid="previous-documents">
                <p className="mb-2 text-sm font-medium">
                  {t("lawyerDocuments.previousTitle")}
                </p>
                <ul className="space-y-2">
                  {lawyer.previousDocuments.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
                    >
                      <FileText className="size-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground">
                          {t(DOCUMENT_TYPE_LABEL[doc.type])}
                        </p>
                        <p className="truncate text-xs" title={doc.fileName}>
                          {doc.fileName} · {t("lawyerDocuments.replacedOn")}{" "}
                          {formatDateTime(doc.supersededAt, locale)}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewDocument(doc)}
                      >
                        <Eye className="size-3.5" />
                        {t("adminLawyerReview.viewDocument")}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rounded-lg border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">
              {t("adminLawyerReview.historyTitle")}
            </h2>
            {lawyer.verificationRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("adminLawyerReview.historyEmpty")}
              </p>
            ) : (
              <ol className="space-y-3">
                {lawyer.verificationRequests.map((request) => (
                  <li
                    key={request.id}
                    data-testid="verification-history-item"
                    className="rounded-md border p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium">
                          {request.type === "update"
                            ? t("adminLawyerReview.requestTypeUpdate")
                            : t("adminLawyerReview.requestTypeInitial")}
                        </span>
                        <Badge
                          variant="outline"
                          className={VERIFICATION_STATUS_BADGE_CLASS[request.status]}
                        >
                          {t(VERIFICATION_STATUS_LABEL[request.status])}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {t("adminLawyerReview.submittedAt")}{" "}
                        {formatDateTime(request.submittedAt, locale)}
                      </span>
                    </div>
                    {request.reviewedAt && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {t("adminLawyerReview.reviewedBy")}{" "}
                        {request.reviewedBy?.name ?? "-"} ·{" "}
                        {formatDateTime(request.reviewedAt, locale)}
                      </p>
                    )}
                    {request.reason && (
                      <p className="mt-2 rounded bg-destructive/10 p-2 text-destructive">
                        {request.reason}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <AlertDialog
        open={lockAction !== null}
        onOpenChange={(open) => !open && setLockAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {lockAction === "lock"
                ? t("adminUsers.lockDialogTitle")
                : t("adminUsers.unlockDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminUsers.dialogAccountPrefix")} <strong>{lawyer.user.email}</strong>{" "}
              {lockAction === "lock"
                ? t("adminUsers.lockDialogDescSuffix")
                : t("adminUsers.unlockDialogDescSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleLock}
              disabled={isTogglingLock}
              className={
                lockAction === "lock"
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }
            >
              {isTogglingLock && <Loader2 className="mr-2 size-4 animate-spin" />}
              {lockAction === "lock"
                ? t("adminUsers.lockConfirm")
                : t("adminUsers.unlockConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={approveTarget !== null}
        onOpenChange={(open) => !open && setApproveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {approveTarget === "credentialUpdate"
                ? t("adminLawyerReview.approveUpdateDialogTitle")
                : t("adminLawyerReview.approveDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {approveTarget === "credentialUpdate"
                ? t("adminLawyerReview.approveUpdateDialogDescription")
                : t("adminLawyerReview.approveDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleApprove}
              disabled={isDeciding}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isDeciding && <Loader2 className="mr-2 size-4 animate-spin" />}
              {approveTarget === "credentialUpdate"
                ? t("adminLawyerReview.approveUpdateButton")
                : t("adminLawyerReview.approveButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {rejectTarget === "credentialUpdate"
                ? t("adminLawyerReview.rejectUpdateDialogTitle")
                : t("adminLawyerReview.rejectDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {rejectTarget === "credentialUpdate"
                ? t("adminLawyerReview.rejectUpdateDialogDescription")
                : t("adminLawyerReview.rejectDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <form id="reject-lawyer-form" onSubmit={handleReject} className="space-y-2" noValidate>
            <div className="flex items-baseline justify-between">
              <Label htmlFor="reject-reason">{t("adminLawyerReview.rejectReasonLabel")}</Label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {rejectReason.trim().length}/{REJECT_REASON_MAX}
              </span>
            </div>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setRejectReasonError(null);
              }}
              placeholder={t("adminLawyerReview.rejectReasonPlaceholder")}
              maxLength={REJECT_REASON_MAX}
              rows={4}
              disabled={isDeciding}
              aria-invalid={Boolean(rejectReasonError)}
            />
            {rejectReasonError && (
              <p className="text-xs text-destructive">{rejectReasonError}</p>
            )}
          </form>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectTarget(null)}
              disabled={isDeciding}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="reject-lawyer-form"
              disabled={isDeciding}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeciding && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("adminLawyerReview.rejectButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatItem({
  label,
  testId,
  warn = false,
  children,
}: {
  label: string;
  testId?: string;
  warn?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd
        data-testid={testId}
        className={warn ? "mt-0.5 text-xl font-semibold text-destructive" : "mt-0.5 text-xl font-semibold"}
      >
        {children}
      </dd>
    </div>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}
