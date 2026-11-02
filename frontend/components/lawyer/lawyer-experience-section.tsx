"use client";

import { AlertCircle, Loader2, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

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
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as lawyerService from "@/services/lawyer.service";
import type { LawyerExperience, MyLawyerProfile } from "@/types/lawyer";

interface LawyerExperienceSectionProps {
  profile: MyLawyerProfile;
  onChange: (profile: MyLawyerProfile) => void;
}

// Education and work history. Edited here only before the first approval —
// the admin reviews it with the rest of the profile; afterwards changes go
// through the credential update request (LawyerCredentialUpdateSection).
export function LawyerExperienceSection({
  profile,
  onChange,
}: LawyerExperienceSectionProps) {
  const { t } = useTranslation();
  const canEdit = profile.permissions.canManageExperiences;
  const isApproved = profile.verificationStatus === "approved";

  // undefined = dialog closed, null = adding, an entry = editing it.
  const [editing, setEditing] = useState<LawyerExperience | null | undefined>();

  const [deleting, setDeleting] = useState<LawyerExperience | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      onChange(await lawyerService.deleteExperience(deleting.id));
      setDeleting(null);
    } catch (err: unknown) {
      setDeleteError(getApiErrorMessage(err) || t("lawyerExperience.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("lawyerExperience.title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("lawyerExperience.subtitle")}
          </p>
        </div>
        {canEdit && (
          <Button variant="outline" onClick={() => setEditing(null)} className="h-9 shrink-0">
            <Plus className="size-4" />
            {t("lawyerExperience.addButton")}
          </Button>
        )}
      </div>

      {isApproved && (
        <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5 shrink-0" />
          {t("lawyerExperience.lockedApproved")}
        </p>
      )}

      {deleteError && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {deleteError}
        </div>
      )}

      {profile.experiences.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          {t("lawyerExperience.empty")}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {profile.experiences.map((experience) => (
            <li key={experience.id} className="flex items-start gap-3 p-3">
              <ExperienceItem experience={experience} />
              {canEdit && (
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setEditing(experience)}
                    title={t("lawyerExperience.editTitle")}
                    aria-label={t("lawyerExperience.editTitle")}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(experience);
                    }}
                    title={t("lawyerExperience.deleteTitle")}
                    aria-label={t("lawyerExperience.deleteTitle")}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing !== undefined && (
        <ExperienceFormDialog
          experience={editing}
          title={
            editing ? t("lawyerExperience.editTitle") : t("lawyerExperience.addTitle")
          }
          description={t("lawyerExperience.formDescription")}
          onSave={(payload) =>
            editing
              ? lawyerService.updateExperience(editing.id, payload)
              : lawyerService.addExperience(payload)
          }
          onSaved={onChange}
          onClose={() => setEditing(undefined)}
        />
      )}

      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("lawyerExperience.deleteDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleting?.title}</strong> — {deleting?.organization}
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
              {t("lawyerExperience.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
