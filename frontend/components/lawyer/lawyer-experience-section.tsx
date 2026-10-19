"use client";

import {
  AlertCircle,
  Briefcase,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { EXPERIENCE_TYPE_LABEL, formatExperiencePeriod } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as lawyerService from "@/services/lawyer.service";
import type {
  ExperienceType,
  LawyerExperience,
  LawyerExperiencePayload,
  MyLawyerProfile,
} from "@/types/lawyer";

const EXPERIENCE_TYPES: ExperienceType[] = ["education", "work"];

interface FormState {
  type: ExperienceType;
  title: string;
  organization: string;
  fromDate: string;
  toDate: string;
}

const EMPTY_FORM: FormState = {
  type: "education",
  title: "",
  organization: "",
  fromDate: "",
  toDate: "",
};

function toFormState(experience: LawyerExperience): FormState {
  return {
    type: experience.type,
    title: experience.title,
    organization: experience.organization,
    fromDate: experience.fromDate ?? "",
    toDate: experience.toDate ?? "",
  };
}

interface LawyerExperienceSectionProps {
  profile: MyLawyerProfile;
  onChange: (profile: MyLawyerProfile) => void;
}

export function LawyerExperienceSection({
  profile,
  onChange,
}: LawyerExperienceSectionProps) {
  const { t, locale } = useTranslation();
  const canEdit = profile.permissions.canEditProfile;

  // undefined = dialog closed, null = adding, an entry = editing it.
  const [editing, setEditing] = useState<LawyerExperience | null | undefined>();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleting, setDeleting] = useState<LawyerExperience | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const openEdit = (experience: LawyerExperience) => {
    setEditing(experience);
    setForm(toFormState(experience));
    setFormError(null);
  };

  const closeDialog = () => setEditing(undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.organization.trim()) {
      setFormError(t("lawyerExperience.requiredError"));
      return;
    }
    if (form.fromDate && form.toDate && form.toDate < form.fromDate) {
      setFormError(t("lawyerExperience.dateRangeError"));
      return;
    }

    const payload: LawyerExperiencePayload = {
      type: form.type,
      title: form.title.trim(),
      organization: form.organization.trim(),
      fromDate: form.fromDate || null,
      toDate: form.toDate || null,
    };

    setIsSaving(true);
    setFormError(null);
    try {
      const updated = editing
        ? await lawyerService.updateExperience(editing.id, payload)
        : await lawyerService.addExperience(payload);
      onChange(updated);
      closeDialog();
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err) || t("lawyerExperience.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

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
          <Button variant="outline" onClick={openAdd} className="h-9 shrink-0">
            <Plus className="size-4" />
            {t("lawyerExperience.addButton")}
          </Button>
        )}
      </div>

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
          {profile.experiences.map((experience) => {
            const period = formatExperiencePeriod(
              experience,
              locale,
              t("lawyerExperience.present"),
            );
            return (
              <li key={experience.id} className="flex items-start gap-3 p-3">
                <div className="mt-0.5 rounded-md bg-muted p-1.5 text-muted-foreground">
                  {experience.type === "education" ? (
                    <GraduationCap className="size-4" />
                  ) : (
                    <Briefcase className="size-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{experience.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {experience.organization}
                  </p>
                  {period && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{period}</p>
                  )}
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEdit(experience)}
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
            );
          })}
        </ul>
      )}

      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t("lawyerExperience.editTitle")
                : t("lawyerExperience.addTitle")}
            </DialogTitle>
            <DialogDescription>{t("lawyerExperience.formDescription")}</DialogDescription>
          </DialogHeader>

          <form id="lawyer-experience-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <p>{formError}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {EXPERIENCE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={form.type === type}
                  onClick={() => setForm((f) => ({ ...f, type }))}
                  disabled={isSaving}
                  className={cn(
                    "rounded-lg border px-3 py-2.5 text-center text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                    form.type === type
                      ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                      : "border-border hover:border-primary/40 hover:bg-accent/40",
                  )}
                >
                  {t(EXPERIENCE_TYPE_LABEL[type])}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="experience-title">
                {form.type === "education"
                  ? t("lawyerExperience.degreeLabel")
                  : t("lawyerExperience.positionLabel")}
              </Label>
              <Input
                id="experience-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                maxLength={150}
                disabled={isSaving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="experience-organization">
                {form.type === "education"
                  ? t("lawyerExperience.schoolLabel")
                  : t("lawyerExperience.organizationLabel")}
              </Label>
              <Input
                id="experience-organization"
                value={form.organization}
                onChange={(e) =>
                  setForm((f) => ({ ...f, organization: e.target.value }))
                }
                maxLength={150}
                disabled={isSaving}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="experience-from">{t("lawyerExperience.fromLabel")}</Label>
                <Input
                  id="experience-from"
                  type="date"
                  value={form.fromDate}
                  onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="experience-to">{t("lawyerExperience.toLabel")}</Label>
                <Input
                  id="experience-to"
                  type="date"
                  value={form.toDate}
                  onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))}
                  disabled={isSaving}
                />
                <p className="text-xs text-muted-foreground">
                  {t("lawyerExperience.toHint")}
                </p>
              </div>
            </div>
          </form>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeDialog} disabled={isSaving}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="lawyer-experience-form" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("lawyerExperience.saveButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
