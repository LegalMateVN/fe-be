"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";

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
import { EXPERIENCE_TYPE_LABEL } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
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
  address: string;
  fromDate: string;
  toDate: string;
}

const EMPTY_FORM: FormState = {
  type: "education",
  title: "",
  organization: "",
  address: "",
  fromDate: "",
  toDate: "",
};

function toFormState(experience: LawyerExperience | null): FormState {
  if (!experience) return EMPTY_FORM;
  return {
    type: experience.type,
    title: experience.title,
    organization: experience.organization,
    address: experience.address ?? "",
    fromDate: experience.fromDate ?? "",
    toDate: experience.toDate ?? "",
  };
}

interface ExperienceFormDialogProps {
  // The entry being edited (its values prefill the form), or null to add.
  experience: LawyerExperience | null;
  title: string;
  description: string;
  onSave: (payload: LawyerExperiencePayload) => Promise<MyLawyerProfile>;
  onSaved: (profile: MyLawyerProfile) => void;
  onClose: () => void;
}

// Add or edit one education/work entry. Used directly on the profile before
// the first approval, and inside a credential update request after it. The
// parent mounts it only while open, so each opening starts from `experience`.
export function ExperienceFormDialog({
  experience,
  title,
  description,
  onSave,
  onSaved,
  onClose,
}: ExperienceFormDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>(() => toFormState(experience));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isWork = form.type === "work";
  // Mirrors needsWorkAddress in the backend's lawyer-verification.rules.ts.
  const needsAddress = isWork && !form.toDate;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.organization.trim()) {
      setError(t("lawyerExperience.requiredError"));
      return;
    }
    if (form.fromDate && form.toDate && form.toDate < form.fromDate) {
      setError(t("lawyerExperience.dateRangeError"));
      return;
    }
    if (needsAddress && !form.address.trim()) {
      setError(t("lawyerExperience.addressRequiredError"));
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      onSaved(
        await onSave({
          type: form.type,
          title: form.title.trim(),
          organization: form.organization.trim(),
          address: isWork ? form.address.trim() || null : null,
          fromDate: form.fromDate || null,
          toDate: form.toDate || null,
        }),
      );
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerExperience.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form
          id="lawyer-experience-form"
          onSubmit={handleSubmit}
          className="space-y-4"
          noValidate
        >
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <p>{error}</p>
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
              {isWork
                ? t("lawyerExperience.positionLabel")
                : t("lawyerExperience.degreeLabel")}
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
              {isWork
                ? t("lawyerExperience.organizationLabel")
                : t("lawyerExperience.schoolLabel")}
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

          {isWork && (
            <div className="space-y-2">
              <Label htmlFor="experience-address">
                {t("lawyerExperience.addressLabel")}
              </Label>
              <Input
                id="experience-address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder={t("lawyerExperience.addressPlaceholder")}
                maxLength={255}
                disabled={isSaving}
              />
              <p className="text-xs text-muted-foreground">
                {needsAddress
                  ? t("lawyerExperience.addressRequiredHint")
                  : t("lawyerExperience.addressOptionalHint")}
              </p>
            </div>
          )}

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
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="lawyer-experience-form" disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {t("lawyerExperience.saveButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
