"use client";

import { ArrowRight, Eye, FileText } from "lucide-react";

import { ExperienceItem } from "@/components/lawyer/experience-item";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { DOCUMENT_TYPE_LABEL, formatFileSize, practiceAreaName } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import type {
  CredentialUpdate,
  LawyerDocument,
  LawyerExperience,
  ProfileValues,
} from "@/types/lawyer";

interface CredentialChangeSummaryProps {
  update: CredentialUpdate;
  onViewDocument: (doc: LawyerDocument) => void;
}

// Old → new for a profile update request, shared by the lawyer's page
// and the admin review page. Replaced documents are labelled as kept: an
// approved update never deletes them.
export function CredentialChangeSummary({
  update,
  onViewDocument,
}: CredentialChangeSummaryProps) {
  const { t, locale } = useTranslation();
  const decided = update.status === "approved";
  const areas = (values: ProfileValues) =>
    values.practiceAreas.map((area) => practiceAreaName(area, locale)).join(", ");
  const years = (values: ProfileValues) =>
    values.yearsOfExperience === null ? null : String(values.yearsOfExperience);

  const fields = [
    {
      label: t("lawyerProfile.licenseNumberLabel"),
      before: update.previous.licenseNumber,
      after: update.proposed.licenseNumber,
      mono: true,
    },
    {
      label: t("lawyerProfile.barAssociationLabel"),
      before: update.previous.barAssociation,
      after: update.proposed.barAssociation,
      mono: false,
    },
    {
      label: t("lawyerProfile.yearsOfExperienceLabel"),
      before: years(update.previous),
      after: years(update.proposed),
      mono: false,
    },
    {
      label: t("lawyerProfile.provinceLabel"),
      before: update.previous.province,
      after: update.proposed.province,
      mono: false,
    },
    {
      label: t("lawyerProfile.lawFirmLabel"),
      before: update.previous.lawFirm,
      after: update.proposed.lawFirm,
      mono: false,
    },
    {
      label: t("lawyerProfile.practiceAreasLabel"),
      before: areas(update.previous),
      after: areas(update.proposed),
      mono: false,
    },
    {
      label: t("lawyerProfile.bioLabel"),
      before: update.previous.bio,
      after: update.proposed.bio,
      mono: false,
      long: true,
    },
  ];

  return (
    <div className="space-y-4" data-testid="credential-change-summary">
      <div className="overflow-hidden rounded-lg border">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-3 border-b bg-muted/50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <span />
          <span>{decided ? t("credentialUpdate.before") : t("credentialUpdate.current")}</span>
          <span />
          <span>{decided ? t("credentialUpdate.after") : t("credentialUpdate.proposed")}</span>
        </div>
        {fields.map((field) => {
          const changed = field.before !== field.after;
          return (
            <div
              key={field.label}
              data-changed={changed}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 border-b px-3 py-2.5 text-sm last:border-b-0"
            >
              <span className="text-muted-foreground">{field.label}</span>
              <span
                className={cn(
                  "break-words",
                  field.mono && "font-mono text-xs",
                  field.long && "line-clamp-6 whitespace-pre-line text-xs",
                  changed && "text-muted-foreground line-through",
                )}
              >
                {field.before || "-"}
              </span>
              <ArrowRight
                className={cn(
                  "size-4",
                  changed ? "text-primary" : "text-muted-foreground/40",
                )}
              />
              {changed ? (
                <span
                  className={cn(
                    "break-words font-medium text-emerald-700 dark:text-emerald-300",
                    field.mono && "font-mono text-xs",
                    field.long && "whitespace-pre-line text-xs",
                  )}
                >
                  {field.after || "-"}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t("credentialUpdate.unchanged")}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {(update.newExperiences.length > 0 ||
        update.supersededExperiences.length > 0) && (
        <>
          <ExperienceGroup
            title={t("credentialUpdate.newExperiences")}
            badge={t("credentialUpdate.newBadge")}
            badgeClass="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
            experiences={update.newExperiences}
            emptyText={t("credentialUpdate.noNewExperiences")}
            testId="credential-new-experiences"
          />
          <ExperienceGroup
            title={t("credentialUpdate.removedExperiences")}
            badge={t("credentialUpdate.removedBadge")}
            badgeClass="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
            experiences={update.supersededExperiences}
            emptyText={t("credentialUpdate.noRemovedExperiences")}
            testId="credential-removed-experiences"
          />
        </>
      )}
      <DocumentGroup
        title={t("credentialUpdate.newDocuments")}
        badge={t("credentialUpdate.newBadge")}
        badgeClass="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
        documents={update.newDocuments}
        emptyText={t("credentialUpdate.noNewDocuments")}
        onView={onViewDocument}
        testId="credential-new-documents"
      />
      <DocumentGroup
        title={t("credentialUpdate.replacedDocuments")}
        badge={t("credentialUpdate.oldBadge")}
        badgeClass="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
        documents={update.supersededDocuments}
        emptyText={t("credentialUpdate.noReplacedDocuments")}
        onView={onViewDocument}
        testId="credential-replaced-documents"
      />
    </div>
  );
}

function DocumentGroup({
  title,
  badge,
  badgeClass,
  documents,
  emptyText,
  onView,
  testId,
}: {
  title: string;
  badge: string;
  badgeClass: string;
  documents: LawyerDocument[];
  emptyText: string;
  onView: (doc: LawyerDocument) => void;
  testId: string;
}) {
  const { t } = useTranslation();

  return (
    <div data-testid={testId}>
      <p className="mb-1.5 text-sm font-medium">{title}</p>
      {documents.length === 0 ? (
        <p className="text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm"
            >
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{t(DOCUMENT_TYPE_LABEL[doc.type])}</span>
                  <Badge variant="outline" className={cn("text-[11px]", badgeClass)}>
                    {badge}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground" title={doc.fileName}>
                  {doc.fileName} · {formatFileSize(doc.size)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onView(doc)}
                title={t("lawyerDocuments.viewTitle")}
                aria-label={t("lawyerDocuments.viewTitle")}
              >
                <Eye className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExperienceGroup({
  title,
  badge,
  badgeClass,
  experiences,
  emptyText,
  testId,
}: {
  title: string;
  badge: string;
  badgeClass: string;
  experiences: LawyerExperience[];
  emptyText: string;
  testId: string;
}) {
  return (
    <div data-testid={testId}>
      <p className="mb-1.5 text-sm font-medium">{title}</p>
      {experiences.length === 0 ? (
        <p className="text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5">
          {experiences.map((experience) => (
            <li
              key={experience.id}
              className="flex items-start gap-3 rounded-md border px-2.5 py-2 text-sm"
            >
              <ExperienceItem experience={experience} />
              <Badge variant="outline" className={cn("shrink-0 text-[11px]", badgeClass)}>
                {badge}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
