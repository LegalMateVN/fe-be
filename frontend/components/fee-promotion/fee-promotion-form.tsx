"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { parseEmailList, VOUCHER_GRANT_MAX_EMAILS } from "@/lib/voucher";
import * as feePromotionService from "@/services/fee-promotion.service";
import { getAllPracticeAreas } from "@/services/practice-area.service";
import type {
  CreatedFeePromotion,
  FeePromotionAudience,
} from "@/types/fee-promotion";
import type { PracticeArea } from "@/types/practice-area";

const DAY_MS = 86_400_000;

const AUDIENCE_OPTION: Record<FeePromotionAudience, TranslationKey> = {
  lawyers: "feePromotions.audienceLawyers",
  practice_areas: "feePromotions.audiencePracticeAreas",
  all: "feePromotions.audienceAll",
};

// <input type="datetime-local"> speaks local time without a zone.
function toLocalInput(date: Date): string {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

// The admin's form for a new fee programme (accountant-voucher.md § B8 L2).
// Nothing is editable afterwards, so the form is all there is. The backend
// checks everything again (the fee below the standard one, the period, the
// lawyers' emails); this only keeps obviously wrong values from being sent.
export function FeePromotionForm({
  standardPercent,
  onClose,
  onCreated,
}: {
  // The current standard fee, for the hint; null while it loads.
  standardPercent: number | null;
  onClose: () => void;
  onCreated: (created: CreatedFeePromotion) => void;
}) {
  const { t } = useTranslation();
  const [now] = useState(() => new Date());
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fee, setFee] = useState("5");
  const [startsAt, setStartsAt] = useState(toLocalInput(now));
  const [endsAt, setEndsAt] = useState(
    toLocalInput(new Date(now.getTime() + 30 * DAY_MS)),
  );
  const [audience, setAudience] = useState<FeePromotionAudience>("lawyers");
  const [emailText, setEmailText] = useState("");
  const [areas, setAreas] = useState<PracticeArea[]>([]);
  const [areaIds, setAreaIds] = useState<number[]>([]);
  const [max, setMax] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAllPracticeAreas()
      .then(setAreas)
      .catch(() => setAreas([]));
  }, []);

  const feeValue = Number(fee.replace(",", "."));
  const emails = parseEmailList(emailText);
  const maxValue = max.trim() === "" ? null : Number(max);
  const isValid =
    name.trim().length >= 3 &&
    Number.isFinite(feeValue) &&
    feeValue > 0 &&
    (standardPercent === null || feeValue < standardPercent) &&
    startsAt !== "" &&
    endsAt !== "" &&
    new Date(endsAt).getTime() > new Date(startsAt).getTime() &&
    (maxValue === null || (Number.isInteger(maxValue) && maxValue >= 1)) &&
    (audience !== "lawyers" ||
      (emails.length > 0 && emails.length <= VOUCHER_GRANT_MAX_EMAILS)) &&
    (audience !== "practice_areas" || areaIds.length > 0);

  const submit = async () => {
    setError(null);
    setIsSaving(true);
    try {
      const created = await feePromotionService.createFeePromotion({
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        feePercent: feeValue,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        audience,
        ...(audience === "lawyers" ? { emails } : {}),
        ...(audience === "practice_areas" ? { practiceAreaIds: areaIds } : {}),
        maxConsultationsPerLawyer: maxValue,
      });
      onCreated(created);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("feePromotions.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleArea = (id: number) =>
    setAreaIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"
        data-testid="fee-promotion-form"
      >
        <DialogHeader>
          <DialogTitle>{t("feePromotions.formTitle")}</DialogTitle>
          <DialogDescription>{t("feePromotions.subtitle")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fee-promotion-name">{t("feePromotions.name")}</Label>
            <Input
              id="fee-promotion-name"
              value={name}
              maxLength={160}
              placeholder={t("feePromotions.namePlaceholder")}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fee-promotion-description">
              {t("feePromotions.description")}
            </Label>
            <Textarea
              id="fee-promotion-description"
              value={description}
              maxLength={500}
              rows={2}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fee-promotion-fee">{t("feePromotions.fee")}</Label>
              <Input
                id="fee-promotion-fee"
                inputMode="decimal"
                value={fee}
                onChange={(event) => setFee(event.target.value)}
              />
              {standardPercent !== null && (
                <p className="text-xs text-muted-foreground">
                  {interpolate(t("feePromotions.feeHint"), {
                    standard: standardPercent,
                  })}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fee-promotion-max">{t("feePromotions.max")}</Label>
              <Input
                id="fee-promotion-max"
                inputMode="numeric"
                value={max}
                onChange={(event) => setMax(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t("feePromotions.maxHint")}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fee-promotion-starts">
                {t("feePromotions.startsAt")}
              </Label>
              <Input
                id="fee-promotion-starts"
                type="datetime-local"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fee-promotion-ends">{t("feePromotions.endsAt")}</Label>
              <Input
                id="fee-promotion-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fee-promotion-audience">
              {t("feePromotions.audience")}
            </Label>
            <Select
              value={audience}
              onValueChange={(value) => setAudience(value as FeePromotionAudience)}
            >
              <SelectTrigger id="fee-promotion-audience" className="w-full">
                <SelectValue>{t(AUDIENCE_OPTION[audience])}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(AUDIENCE_OPTION) as FeePromotionAudience[]).map(
                  (option) => (
                    <SelectItem key={option} value={option}>
                      {t(AUDIENCE_OPTION[option])}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          {audience === "lawyers" && (
            <div className="space-y-1.5">
              <Label htmlFor="fee-promotion-emails">
                {t("feePromotions.emails")}
              </Label>
              <Textarea
                id="fee-promotion-emails"
                rows={4}
                value={emailText}
                onChange={(event) => setEmailText(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t("feePromotions.emailsHint")}
              </p>
            </div>
          )}

          {audience === "practice_areas" && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">
                {t("feePromotions.practiceAreas")}
              </legend>
              <div
                className="grid max-h-48 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2"
                data-testid="fee-promotion-areas"
              >
                {areas.map((area) => (
                  <label
                    key={area.id}
                    className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted"
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={areaIds.includes(area.id)}
                      onChange={() => toggleArea(area.id)}
                    />
                    {area.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {error && (
            <p
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              role="alert"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={submit}
            disabled={!isValid || isSaving}
            data-testid="fee-promotion-submit"
          >
            {isSaving && <Loader2 className="size-4 animate-spin" />}
            {t("feePromotions.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
