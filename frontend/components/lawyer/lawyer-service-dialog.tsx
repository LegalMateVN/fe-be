"use client";

import { AlertCircle, Loader2, Phone } from "lucide-react";
import { useState } from "react";

import { practiceAreaName } from "@/components/home/home-shared";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { lawyerEarning } from "@/lib/lawyer-schedule";
import { cn } from "@/lib/utils";
import * as lawyerService from "@/services/lawyer.service";
import type {
  LawyerServicePayload,
  MyLawyerService,
  MyServicesResponse,
} from "@/types/lawyer";

// Must match MAX_SERVICE_DURATION_MINUTES in the backend's
// lawyer-schedule.rules.ts.
const MAX_DURATION_MINUTES = 240;

interface FormState {
  practiceAreaId: number | null;
  name: string;
  description: string;
  allowsCall: boolean;
  durationMinutes: number;
  // Kept as typed, so the field can be empty while editing.
  price: string;
  allowScheduled: boolean;
  allowInstant: boolean;
}

function toFormState(
  service: MyLawyerService | null,
  data: MyServicesResponse,
): FormState {
  if (service) {
    return {
      practiceAreaId: service.practiceArea.id,
      name: service.name,
      description: service.description ?? "",
      allowsCall: service.allowsCall,
      durationMinutes: service.durationMinutes,
      price: String(service.price),
      allowScheduled: service.allowScheduled,
      allowInstant: service.allowInstant,
    };
  }
  return {
    practiceAreaId: data.practiceAreas.length === 1 ? data.practiceAreas[0].id : null,
    name: "",
    description: "",
    allowsCall: false,
    durationMinutes: data.rules.slotStepMinutes * 2,
    price: "",
    allowScheduled: true,
    allowInstant: false,
  };
}

// Add (service = null) or edit one service. Mounted per open, so the form
// starts from the service it edits.
export function LawyerServiceDialog({
  service,
  data,
  onClose,
  onSaved,
}: {
  service: MyLawyerService | null;
  data: MyServicesResponse;
  onClose: () => void;
  onSaved: (data: MyServicesResponse) => void;
}) {
  const { t, locale } = useTranslation();
  const [form, setForm] = useState<FormState>(() => toFormState(service, data));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { rules } = data;
  const durations = Array.from(
    { length: Math.floor(MAX_DURATION_MINUTES / rules.slotStepMinutes) },
    (_, i) => (i + 1) * rules.slotStepMinutes,
  );
  // A service edited after the admin changed the step keeps its duration.
  if (!durations.includes(form.durationMinutes)) durations.push(form.durationMinutes);
  const price = form.price === "" ? null : Number(form.price);
  const priceRange = {
    min: formatVnd(rules.minServicePrice, locale),
    max: formatVnd(rules.maxServicePrice, locale),
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || form.practiceAreaId === null || price === null) {
      setError(t("lawyerServices.requiredError"));
      return;
    }
    if (!form.allowScheduled && !form.allowInstant) {
      setError(t("lawyerServices.modeError"));
      return;
    }
    if (price < rules.minServicePrice || price > rules.maxServicePrice) {
      setError(interpolate(t("lawyerServices.priceError"), priceRange));
      return;
    }

    const payload: LawyerServicePayload = {
      practiceAreaId: form.practiceAreaId,
      name: form.name.trim(),
      description: form.description.trim() || null,
      allowsCall: form.allowsCall,
      durationMinutes: form.durationMinutes,
      price,
      allowScheduled: form.allowScheduled,
      allowInstant: form.allowInstant,
    };
    setIsSaving(true);
    setError(null);
    try {
      onSaved(
        service
          ? await lawyerService.updateService(service.id, payload)
          : await lawyerService.createService(payload),
      );
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerServices.saveError"));
      setIsSaving(false);
    }
  };

  const chip = (selected: boolean) =>
    cn(
      "rounded-lg border px-3 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
      selected
        ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
        : "border-border hover:border-primary/40 hover:bg-accent/40",
    );

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {service ? t("lawyerServices.editTitle") : t("lawyerServices.addTitle")}
          </DialogTitle>
          <DialogDescription>{t("lawyerServices.formDescription")}</DialogDescription>
        </DialogHeader>

        <form id="lawyer-service-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="service-name">{t("lawyerServices.nameLabel")}</Label>
            <Input
              id="service-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={t("lawyerServices.namePlaceholder")}
              maxLength={150}
              disabled={isSaving}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t("lawyerServices.areaLabel")}</legend>
            <div className="flex flex-wrap gap-2">
              {data.practiceAreas.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  aria-pressed={form.practiceAreaId === area.id}
                  onClick={() => setForm((f) => ({ ...f, practiceAreaId: area.id }))}
                  disabled={isSaving}
                  className={chip(form.practiceAreaId === area.id)}
                >
                  {practiceAreaName(area, locale)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Chat is in every consultation (§3.2), so the only thing to
                decide is whether this service may also be held as a call —
                the client picks which one they want when they book. */}
            <fieldset>
              <legend className="mb-2 text-sm font-medium">
                {t("lawyerServices.channelLabel")}
              </legend>
              <button
                type="button"
                role="switch"
                aria-checked={form.allowsCall}
                onClick={() => setForm((f) => ({ ...f, allowsCall: !f.allowsCall }))}
                disabled={isSaving}
                data-testid="service-allows-call"
                className={cn(
                  chip(form.allowsCall),
                  "flex w-full items-center justify-center gap-1.5",
                )}
              >
                <Phone className="size-4" />
                {t("lawyerServices.allowsCallLabel")}
              </button>
              <p className="mt-2 text-xs text-muted-foreground">
                {t("lawyerServices.allowsCallHint")}
              </p>
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="service-price">{t("lawyerServices.priceLabel")}</Label>
              <Input
                id="service-price"
                type="number"
                inputMode="numeric"
                min={rules.minServicePrice}
                max={rules.maxServicePrice}
                step={10_000}
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                disabled={isSaving}
              />
              <p className="text-xs text-muted-foreground">
                {price !== null && price > 0
                  ? interpolate(t("lawyerServices.earningHint"), {
                      amount: formatVnd(lawyerEarning(price, rules.platformFeePercent), locale),
                      fee: rules.platformFeePercent,
                    })
                  : interpolate(t("lawyerServices.priceHint"), priceRange)}
              </p>
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">
              {t("lawyerServices.durationLabel")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {durations.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={form.durationMinutes === minutes}
                  onClick={() => setForm((f) => ({ ...f, durationMinutes: minutes }))}
                  disabled={isSaving}
                  className={cn(chip(form.durationMinutes === minutes), "min-w-20 tabular-nums")}
                >
                  {interpolate(t("lawyerPage.minutes"), { n: minutes })}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t("lawyerServices.modesLabel")}</legend>
            <ModeSwitch
              id="service-allow-scheduled"
              label={t("lawyerServices.allowScheduled")}
              hint={t("lawyerServices.allowScheduledHint")}
              checked={form.allowScheduled}
              disabled={isSaving}
              onChange={(allowScheduled) => setForm((f) => ({ ...f, allowScheduled }))}
            />
            <ModeSwitch
              id="service-allow-instant"
              label={t("lawyerServices.allowInstant")}
              hint={t("lawyerServices.allowInstantHint")}
              checked={form.allowInstant}
              disabled={isSaving}
              onChange={(allowInstant) => setForm((f) => ({ ...f, allowInstant }))}
            />
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="service-description">{t("lawyerServices.descriptionLabel")}</Label>
            <Textarea
              id="service-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={t("lawyerServices.descriptionPlaceholder")}
              maxLength={1000}
              className="min-h-20"
              disabled={isSaving}
            />
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="lawyer-service-form" disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {t("lawyerServices.saveButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ModeSwitch({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border px-3 py-2.5">
      <div>
        <Label htmlFor={id} className="font-medium">
          {label}
        </Label>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value)}
        disabled={disabled}
        className="mt-0.5"
      />
    </div>
  );
}
