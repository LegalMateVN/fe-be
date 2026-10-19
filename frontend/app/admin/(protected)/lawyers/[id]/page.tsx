"use client";

import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Check,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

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
  formatExperiencePeriod,
  formatFileSize,
  openSignedUrl,
  practiceAreaName,
  VERIFICATION_STATUS_BADGE_CLASS,
  VERIFICATION_STATUS_LABEL,
} from "@/lib/lawyer";
import * as lawyerAdminService from "@/services/lawyer-admin.service";
import type { LawyerAdminDetail, LawyerDocument } from "@/types/lawyer";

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

  const [showApprove, setShowApprove] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectReasonError, setRejectReasonError] = useState<string | null>(null);
  const [isDeciding, setIsDeciding] = useState(false);

  useDocumentTitle(
    lawyer ? `${lawyer.user.name} · LegalMate Admin` : undefined,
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
    setIsDeciding(true);
    setActionError(null);
    try {
      setLawyer(await lawyerAdminService.approveLawyer(lawyerId));
      setShowApprove(false);
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("adminLawyerReview.approveError"));
      setShowApprove(false);
    } finally {
      setIsDeciding(false);
    }
  };

  const openReject = () => {
    setRejectReason("");
    setRejectReasonError(null);
    setShowReject(true);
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
      setLawyer(await lawyerAdminService.rejectLawyer(lawyerId, reason));
      setShowReject(false);
    } catch (err: unknown) {
      setRejectReasonError(
        getApiErrorMessage(err) || t("adminLawyerReview.rejectError"),
      );
    } finally {
      setIsDeciding(false);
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
      <div className="mx-auto max-w-5xl">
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
    <div className="mx-auto max-w-5xl">
      {backLink}

      <div className="mb-5 flex flex-col gap-4 rounded-lg border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-12">
            {lawyer.user.avatarUrl && (
              <AvatarImage src={lawyer.user.avatarUrl} alt={lawyer.user.name} />
            )}
            <AvatarFallback className="bg-primary text-lg font-bold text-primary-foreground">
              {lawyer.user.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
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

        {isPending && (
          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              onClick={openReject}
              className="h-10 border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="size-4" />
              {t("adminLawyerReview.rejectButton")}
            </Button>
            <Button
              onClick={() => setShowApprove(true)}
              className="h-10 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Check className="size-4" />
              {t("adminLawyerReview.approveButton")}
            </Button>
          </div>
        )}
      </div>

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {actionError}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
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
                {lawyer.experiences.map((experience) => {
                  const period = formatExperiencePeriod(
                    experience,
                    locale,
                    t("lawyerExperience.present"),
                  );
                  return (
                    <li key={experience.id} className="flex gap-3">
                      <div className="mt-0.5 h-fit rounded-md bg-muted p-1.5 text-muted-foreground">
                        {experience.type === "education" ? (
                          <GraduationCap className="size-4" />
                        ) : (
                          <Briefcase className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0 text-sm">
                        <p className="font-medium">{experience.title}</p>
                        <p className="text-muted-foreground">{experience.organization}</p>
                        {period && (
                          <p className="text-xs text-muted-foreground">{period}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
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
                      <Badge
                        variant="outline"
                        className={VERIFICATION_STATUS_BADGE_CLASS[request.status]}
                      >
                        {t(VERIFICATION_STATUS_LABEL[request.status])}
                      </Badge>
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

      <AlertDialog open={showApprove} onOpenChange={setShowApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("adminLawyerReview.approveDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminLawyerReview.approveDialogDescription")}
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
              {t("adminLawyerReview.approveButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showReject} onOpenChange={setShowReject}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminLawyerReview.rejectDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminLawyerReview.rejectDialogDescription")}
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
              onClick={() => setShowReject(false)}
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
