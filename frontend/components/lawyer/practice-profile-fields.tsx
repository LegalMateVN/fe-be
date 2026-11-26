"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { practiceAreaName } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import type { ProfileValues, UpdateLawyerProfilePayload } from "@/types/lawyer";
import type { PracticeArea, PracticeAreaSummary } from "@/types/practice-area";

type AreaOption = Pick<PracticeAreaSummary, "id" | "name" | "nameEn">;

// Must match UpdateLawyerProfileDto on the backend.
export const MAX_BIO_LENGTH = 3000;
const MAX_PRACTICE_AREAS = 10;
const MAX_YEARS_OF_EXPERIENCE = 70;

// The practice profile's own fields as typed: text everywhere, the areas
// as ids.
export interface PracticeFieldsState {
  bio: string;
  yearsOfExperience: string;
  licenseNumber: string;
  barAssociation: string;
  lawFirm: string;
  province: string;
  practiceAreaIds: number[];
}

export function toFieldsState(values: ProfileValues): PracticeFieldsState {
  return {
    bio: values.bio ?? "",
    yearsOfExperience:
      values.yearsOfExperience === null ? "" : String(values.yearsOfExperience),
    licenseNumber: values.licenseNumber ?? "",
    barAssociation: values.barAssociation ?? "",
    lawFirm: values.lawFirm ?? "",
    province: values.province ?? "",
    practiceAreaIds: values.practiceAreas.map((area) => area.id),
  };
}

const emptyToNull = (value: string) => (value.trim() ? value.trim() : null);

// What PATCH /lawyer/profile (or the update request) gets. Call
// yearsOfExperienceError first: an invalid number is not sent.
export function toFieldsPayload(state: PracticeFieldsState): UpdateLawyerProfilePayload {
  return {
    bio: emptyToNull(state.bio),
    yearsOfExperience: state.yearsOfExperience.trim()
      ? Number(state.yearsOfExperience)
      : null,
    licenseNumber: emptyToNull(state.licenseNumber),
    barAssociation: emptyToNull(state.barAssociation),
    lawFirm: emptyToNull(state.lawFirm),
    province: emptyToNull(state.province),
    practiceAreaIds: state.practiceAreaIds,
  };
}

// Whether the typed fields differ from `values` once trimmed; areas compare
// as a set.
export function fieldsDiffer(state: PracticeFieldsState, values: ProfileValues): boolean {
  const payload = toFieldsPayload(state);
  const scalars = [
    "bio",
    "yearsOfExperience",
    "licenseNumber",
    "barAssociation",
    "lawFirm",
    "province",
  ] as const;
  if (scalars.some((field) => payload[field] !== values[field])) return true;
  const ids = new Set(values.practiceAreas.map((area) => area.id));
  return (
    state.practiceAreaIds.length !== ids.size ||
    state.practiceAreaIds.some((id) => !ids.has(id))
  );
}

export function yearsOfExperienceError(state: PracticeFieldsState): boolean {
  if (!state.yearsOfExperience.trim()) return false;
  const years = Number(state.yearsOfExperience);
  return !(Number.isInteger(years) && years >= 0 && years <= MAX_YEARS_OF_EXPERIENCE);
}

interface PracticeProfileFieldsProps {
  value: PracticeFieldsState;
  onChange: (value: PracticeFieldsState) => void;
  // The active areas to pick from; the ones already picked stay listed even
  // if an admin hid them since, so they can still be unpicked.
  practiceAreas: PracticeArea[];
  selectedAreas: AreaOption[];
  disabled: boolean;
  yearsError: string | null;
  // Distinct ids when two forms are on the same page.
  idPrefix: string;
  // An update request: under each changed field, what it is now.
  current?: ProfileValues;
}

// The fields of the practice profile, shared by the profile form (before the
// first approval) and the profile update request (after it).
export function PracticeProfileFields({
  value,
  onChange,
  practiceAreas,
  selectedAreas,
  disabled,
  yearsError,
  idPrefix,
  current,
}: PracticeProfileFieldsProps) {
  const { t, locale } = useTranslation();
  const set = <K extends keyof PracticeFieldsState>(field: K, next: PracticeFieldsState[K]) =>
    onChange({ ...value, [field]: next });

  const areaOptions: AreaOption[] = [
    ...practiceAreas,
    ...selectedAreas.filter((selected) => !practiceAreas.some((area) => area.id === selected.id)),
  ];

  const toggleArea = (id: number) => {
    const selected = value.practiceAreaIds.includes(id);
    if (!selected && value.practiceAreaIds.length >= MAX_PRACTICE_AREAS) return;
    set(
      "practiceAreaIds",
      selected ? value.practiceAreaIds.filter((areaId) => areaId !== id) : [...value.practiceAreaIds, id],
    );
  };

  // "Hiện tại: …" under a field the request changes.
  const currentHint = (field: Exclude<keyof PracticeFieldsState, "practiceAreaIds">) => {
    if (!current) return null;
    const payload = toFieldsPayload(value);
    if (payload[field] === current[field]) return null;
    return (
      <p className="text-xs text-muted-foreground" data-testid={`${idPrefix}-current-${field}`}>
        {t("credentialUpdate.current")}: {current[field] ?? "-"}
      </p>
    );
  };

  const textField = (
    field: "licenseNumber" | "barAssociation" | "province" | "lawFirm",
    label: string,
    placeholder: string,
    maxLength: number,
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-${field}`}>{label}</Label>
      <Input
        id={`${idPrefix}-${field}`}
        value={value[field]}
        onChange={(e) => set(field, e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        className="h-10"
      />
      {currentHint(field)}
    </div>
  );

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {textField(
          "licenseNumber",
          t("lawyerProfile.licenseNumberLabel"),
          "12345/TP/LS-CCHN",
          50,
        )}
        {textField(
          "barAssociation",
          t("lawyerProfile.barAssociationLabel"),
          t("lawyerProfile.barAssociationPlaceholder"),
          150,
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-yearsOfExperience`}>
            {t("lawyerProfile.yearsOfExperienceLabel")}
          </Label>
          <Input
            id={`${idPrefix}-yearsOfExperience`}
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_YEARS_OF_EXPERIENCE}
            value={value.yearsOfExperience}
            onChange={(e) => set("yearsOfExperience", e.target.value)}
            disabled={disabled}
            aria-invalid={Boolean(yearsError)}
            className="h-10"
          />
          {yearsError ? (
            <p className="text-xs text-destructive">{yearsError}</p>
          ) : (
            currentHint("yearsOfExperience")
          )}
        </div>
        {textField(
          "province",
          t("lawyerProfile.provinceLabel"),
          t("lawyerProfile.provincePlaceholder"),
          100,
        )}
        {textField(
          "lawFirm",
          t("lawyerProfile.lawFirmLabel"),
          t("lawyerProfile.lawFirmPlaceholder"),
          150,
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor={`${idPrefix}-bio`}>{t("lawyerProfile.bioLabel")}</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {value.bio.length}/{MAX_BIO_LENGTH}
          </span>
        </div>
        <Textarea
          id={`${idPrefix}-bio`}
          value={value.bio}
          onChange={(e) => set("bio", e.target.value)}
          placeholder={t("lawyerProfile.bioPlaceholder")}
          maxLength={MAX_BIO_LENGTH}
          rows={5}
          disabled={disabled}
        />
        {current && toFieldsPayload(value).bio !== current.bio && (
          <p className="text-xs text-muted-foreground">{t("credentialUpdate.bioChanged")}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label>{t("lawyerProfile.practiceAreasLabel")}</Label>
        <p className="text-xs text-muted-foreground">
          {interpolate(t("lawyerProfile.practiceAreasHint"), { max: MAX_PRACTICE_AREAS })}
        </p>
        <div className="flex flex-wrap gap-2">
          {areaOptions.map((area) => {
            const isSelected = value.practiceAreaIds.includes(area.id);
            return (
              <button
                key={area.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleArea(area.id)}
                disabled={disabled}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  isSelected
                    ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                    : "border-border hover:border-primary/40 hover:bg-accent/40",
                )}
              >
                {practiceAreaName(area, locale)}
              </button>
            );
          })}
        </div>
        {current && fieldsDiffer({ ...toFieldsState(current), practiceAreaIds: value.practiceAreaIds }, current) && (
          <p className="text-xs text-muted-foreground">
            {t("credentialUpdate.current")}:{" "}
            {current.practiceAreas.map((area) => practiceAreaName(area, locale)).join(", ") || "-"}
          </p>
        )}
      </div>
    </div>
  );
}
