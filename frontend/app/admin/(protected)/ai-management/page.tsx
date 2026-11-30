"use client";

import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Cloud,
  KeyRound,
  Loader2,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import * as thinkingLevelService from "@/services/thinking-level.service";
import * as geminiModelService from "@/services/gemini-model.service";
import type { GeminiModel } from "@/services/gemini-model.service";
import * as geminiProviderService from "@/services/gemini-provider.service";
import type { GeminiProvider } from "@/services/gemini-provider.service";
import type {
  GeminiThinkingLevel,
  ResponseStyle,
  ThinkingLevelOption,
} from "@/types/chat";
import type { TranslationKey } from "@/lib/i18n/translations";

// 5 answer-length presets — hides the "token" concept entirely from admins
// (not technical), only shows the label + an estimated word count. `words`
// (targetWords) is what ACTUALLY controls the answer's length (sent
// directly to the AI service, see
// GenerationService._build_length_guidance) — `tokens` (maxOutputTokens) is
// now only a SAFETY ceiling behind it (thinking_config is always
// AUTOMATIC). Real benchmarks confirmed: the minimum safe floor is 4096,
// and automatic thinking can eat up nearly the whole ceiling at the longer
// presets (e.g. the 1200-word preset was once observed using
// 15728/16384 tokens of thinking — 96% of the old ceiling), so the
// ceilings above no longer scale by an exact power of 2 (the 900-word
// preset uses 24576, not 16384*2) — presetIndexForTokens can therefore no
// longer be inverted via log2, it must find the closest matching preset
// instead.
//
// `words` is reduced by ~1/3 at each preset compared to before (150/300/
// 600/900/1200 -> 100/200/400/600/800) — real measurements confirmed
// targetWords directly affects "generate" time even while thinking_config
// stays AUTOMATIC: for the same type of question, the 150-word preset
// takes ~13s, the 300-word preset ~21-26s (see
// latency-optimization-notes.md, ai repo). `tokens` is KEPT UNCHANGED —
// a lower targetWords with the same wide ceiling only makes it SAFER
// against the risk of a truncated answer, not the opposite risk. Existing
// DB data (key=low/medium/high) was synced to the new presets via the
// migration 1700000000025-ReduceThinkingLevelTargetWords (backend).
const LENGTH_PRESETS: {
  tokens: number;
  words: number;
  labelKey: TranslationKey;
}[] = [
  { tokens: 8192, words: 100, labelKey: "adminThinkingLevels.presetShort" },
  { tokens: 16384, words: 200, labelKey: "adminThinkingLevels.presetBalanced" },
  {
    tokens: 20480,
    words: 400,
    labelKey: "adminThinkingLevels.presetDetailed",
  },
  {
    tokens: 24576,
    words: 600,
    labelKey: "adminThinkingLevels.presetIndepth",
  },
  {
    tokens: 32768,
    words: 800,
    labelKey: "adminThinkingLevels.presetVeryDetailed",
  },
];

function presetIndexForTokens(maxOutputTokens: number): number {
  const exactIndex = LENGTH_PRESETS.findIndex(
    (p) => p.tokens === maxOutputTokens,
  );
  if (exactIndex !== -1) return exactIndex;

  // No exact match (data was edited by hand via the API, not through this
  // UI) — picks the closest tokens preset instead of inverting a formula,
  // since the presets are no longer evenly spaced by a power of 2 (see
  // the LENGTH_PRESETS comment).
  let closestIndex = 0;
  let closestDiff = Infinity;
  LENGTH_PRESETS.forEach((preset, index) => {
    const diff = Math.abs(preset.tokens - maxOutputTokens);
    if (diff < closestDiff) {
      closestDiff = diff;
      closestIndex = index;
    }
  });
  return closestIndex;
}

// targetWords doesn't always match EXACTLY the preset corresponding to the
// current maxOutputTokens (e.g. the token ceiling was edited by hand for
// extra safety headroom without changing targetWords) — finds the preset
// matching the EXACT word count first, only falling back to inferring
// from tokens if no preset matches (data customized by hand via the API).
function presetIndexForLevel(level: ThinkingLevelOption): number {
  const byWords = LENGTH_PRESETS.findIndex((p) => p.words === level.targetWords);
  return byWords !== -1 ? byWords : presetIndexForTokens(level.maxOutputTokens);
}

const GEMINI_THINKING_OPTIONS: {
  value: GeminiThinkingLevel | null;
  labelKey: TranslationKey;
}[] = [
  { value: null, labelKey: "adminThinkingLevels.geminiThinkingAuto" },
  { value: "minimal", labelKey: "adminThinkingLevels.geminiThinkingMinimal" },
  { value: "low", labelKey: "adminThinkingLevels.geminiThinkingLow" },
  { value: "medium", labelKey: "adminThinkingLevels.geminiThinkingMedium" },
  { value: "high", labelKey: "adminThinkingLevels.geminiThinkingHigh" },
];

const STYLE_OPTIONS: { value: ResponseStyle; labelKey: TranslationKey }[] = [
  { value: "neutral", labelKey: "adminThinkingLevels.styleNeutral" },
  { value: "formal", labelKey: "adminThinkingLevels.styleFormal" },
  { value: "friendly", labelKey: "adminThinkingLevels.styleFriendly" },
];

interface FormState {
  labelVi: string;
  labelEn: string;
  lengthPresetIndex: number;
  isDefault: boolean;
  isActive: boolean;
  styleKey: ResponseStyle;
  geminiThinkingLevel: GeminiThinkingLevel | null;
}

function toFormState(level: ThinkingLevelOption): FormState {
  return {
    labelVi: level.labelVi,
    labelEn: level.labelEn,
    lengthPresetIndex: presetIndexForLevel(level),
    isDefault: level.isDefault,
    isActive: level.isActive,
    styleKey: level.styleKey,
    geminiThinkingLevel: level.geminiThinkingLevel ?? null,
  };
}

const PROVIDER_OPTIONS: {
  value: GeminiProvider;
  labelKey: TranslationKey;
  descriptionKey: TranslationKey;
  icon: typeof KeyRound;
}[] = [
  {
    value: "ai_studio",
    labelKey: "adminGeminiProvider.optionAiStudioLabel",
    descriptionKey: "adminGeminiProvider.optionAiStudioDescription",
    icon: KeyRound,
  },
  {
    value: "vertex_ai",
    labelKey: "adminGeminiProvider.optionVertexAiLabel",
    descriptionKey: "adminGeminiProvider.optionVertexAiDescription",
    icon: Cloud,
  },
];

export default function AiManagementPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("adminAiManagement.title")} · LegalMateVN Admin`);

  // --- Thinking levels -----------------------------------------------------
  const [levels, setLevels] = useState<ThinkingLevelOption[]>([]);
  const [isLoadingLevels, setIsLoadingLevels] = useState(true);
  const [levelsFetchError, setLevelsFetchError] = useState<string | null>(
    null,
  );

  const [editingLevel, setEditingLevel] = useState<ThinkingLevelOption | null>(
    null,
  );
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deletingLevel, setDeletingLevel] =
    useState<ThinkingLevelOption | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadLevels = async () => {
    setIsLoadingLevels(true);
    setLevelsFetchError(null);
    try {
      const data = await thinkingLevelService.getAllThinkingLevels();
      setLevels(data.slice().sort((a, b) => a.sortOrder - b.sortOrder));
    } catch (err: unknown) {
      setLevelsFetchError(
        getApiErrorMessage(err) || t("adminThinkingLevels.fetchError"),
      );
    } finally {
      setIsLoadingLevels(false);
    }
  };

  // --- Gemini provider source ----------------------------------------------
  const [currentProvider, setCurrentProvider] =
    useState<GeminiProvider | null>(null);
  const [selectedProvider, setSelectedProvider] =
    useState<GeminiProvider | null>(null);
  const [isLoadingProvider, setIsLoadingProvider] = useState(true);
  const [providerFetchError, setProviderFetchError] = useState<string | null>(
    null,
  );
  const [providerSaveError, setProviderSaveError] = useState<string | null>(
    null,
  );
  const [isSavingProvider, setIsSavingProvider] = useState(false);
  const [providerSavedJustNow, setProviderSavedJustNow] = useState(false);
  // The Gemini model used to answer, SEPARATE per provider — a GeminiModels
  // row id (real FK, see gemini-provider-setting.entity.ts), not the name
  // string directly. Draft (currently being picked) and saved (already
  // saved) are kept separate like the provider above, so "has unsaved
  // changes" is detected correctly for both the model and the provider.
  const [aiStudioModelId, setAiStudioModelId] = useState<number | null>(null);
  const [vertexAiModelId, setVertexAiModelId] = useState<number | null>(null);
  const [savedAiStudioModelId, setSavedAiStudioModelId] = useState<
    number | null
  >(null);
  const [savedVertexAiModelId, setSavedVertexAiModelId] = useState<
    number | null
  >(null);

  // Selectable models for the dropdown — backed by the GeminiModels table
  // (admin/gemini-models) instead of a hardcoded array, so devs can add/
  // remove entries via API without redeploying the FE.
  const [geminiModels, setGeminiModels] = useState<GeminiModel[]>([]);
  const [modelsFetchError, setModelsFetchError] = useState<string | null>(
    null,
  );

  const loadGeminiModels = async () => {
    setModelsFetchError(null);
    try {
      const models = await geminiModelService.getGeminiModels();
      setGeminiModels(models.slice().sort((a, b) => a.sortOrder - b.sortOrder));
    } catch (err: unknown) {
      setModelsFetchError(
        getApiErrorMessage(err) || t("adminGeminiProvider.modelsFetchError"),
      );
    }
  };

  const loadProviderSetting = async () => {
    setIsLoadingProvider(true);
    setProviderFetchError(null);
    try {
      const setting = await geminiProviderService.getGeminiProviderSetting();
      setCurrentProvider(setting.provider);
      setSelectedProvider(setting.provider);
      setAiStudioModelId(setting.aiStudioModelId);
      setSavedAiStudioModelId(setting.aiStudioModelId);
      setVertexAiModelId(setting.vertexAiModelId);
      setSavedVertexAiModelId(setting.vertexAiModelId);
    } catch (err: unknown) {
      setProviderFetchError(
        getApiErrorMessage(err) || t("adminGeminiProvider.fetchError"),
      );
    } finally {
      setIsLoadingProvider(false);
    }
  };

  // queueMicrotask, not a direct call: the loaders set state before their
  // first await, and setting state straight from an effect body cascades
  // renders (the same pattern as the other pages).
  useEffect(() => {
    queueMicrotask(() => {
      loadLevels();
      loadProviderSetting();
      loadGeminiModels();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenEdit = (level: ThinkingLevelOption) => {
    setEditingLevel(level);
    setForm(toFormState(level));
    setFormError(null);
  };

  const handleCloseModal = () => {
    setEditingLevel(null);
    setForm(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLevel || !form) return;

    setFormError(null);
    setIsSubmitting(true);
    try {
      await thinkingLevelService.updateThinkingLevel(editingLevel.id, {
        labelVi: form.labelVi,
        labelEn: form.labelEn,
        maxOutputTokens: LENGTH_PRESETS[form.lengthPresetIndex].tokens,
        targetWords: LENGTH_PRESETS[form.lengthPresetIndex].words,
        isDefault: form.isDefault,
        isActive: form.isActive,
        styleKey: form.styleKey,
        geminiThinkingLevel: form.geminiThinkingLevel,
      });
      handleCloseModal();
      await loadLevels();
    } catch (err: unknown) {
      setFormError(
        getApiErrorMessage(err) || t("adminThinkingLevels.saveError"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLevel) return;

    setIsDeleting(true);
    try {
      await thinkingLevelService.deleteThinkingLevel(deletingLevel.id);
      setDeletingLevel(null);
      await loadLevels();
    } catch (err: unknown) {
      setLevelsFetchError(
        getApiErrorMessage(err) || t("adminThinkingLevels.deleteError"),
      );
      setDeletingLevel(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSelectProvider = (value: GeminiProvider) => {
    if (isSavingProvider) return;
    setSelectedProvider(value);
    setProviderSavedJustNow(false);
  };

  const handleModelChange = (provider: GeminiProvider, value: string) => {
    const modelId = Number(value);
    if (provider === "ai_studio") {
      setAiStudioModelId(modelId);
    } else {
      setVertexAiModelId(modelId);
    }
    setProviderSavedJustNow(false);
  };

  const handleSaveProvider = async () => {
    if (
      !selectedProvider ||
      !hasUnsavedProviderChange ||
      aiStudioModelId === null ||
      vertexAiModelId === null
    ) {
      return;
    }

    setProviderSaveError(null);
    setProviderSavedJustNow(false);
    setIsSavingProvider(true);
    try {
      const setting = await geminiProviderService.updateGeminiProviderSetting({
        provider: selectedProvider,
        aiStudioModelId,
        vertexAiModelId,
      });
      setCurrentProvider(setting.provider);
      setSelectedProvider(setting.provider);
      setAiStudioModelId(setting.aiStudioModelId);
      setSavedAiStudioModelId(setting.aiStudioModelId);
      setVertexAiModelId(setting.vertexAiModelId);
      setSavedVertexAiModelId(setting.vertexAiModelId);
      setProviderSavedJustNow(true);
    } catch (err: unknown) {
      setProviderSaveError(
        getApiErrorMessage(err) || t("adminGeminiProvider.saveError"),
      );
    } finally {
      setIsSavingProvider(false);
    }
  };

  const hasUnsavedProviderChange =
    selectedProvider !== null &&
    (selectedProvider !== currentProvider ||
      aiStudioModelId !== savedAiStudioModelId ||
      vertexAiModelId !== savedVertexAiModelId);


  const renderGeminiThinkingOption = (
    option: (typeof GEMINI_THINKING_OPTIONS)[number],
  ) => {
    const isSelected = form?.geminiThinkingLevel === option.value;
    return (
      <button
        key={option.value ?? "auto"}
        type="button"
        onClick={() =>
          setForm((f) => f && { ...f, geminiThinkingLevel: option.value })
        }
        disabled={isSubmitting}
        className={cn(
          "min-w-0 truncate rounded-lg border px-1 py-2.5 text-center text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
          isSelected
            ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
            : "border-border hover:border-primary/40 hover:bg-accent/40",
        )}
      >
        {t(option.labelKey)}
      </button>
    );
  };
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{t("adminAiManagement.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminAiManagement.subtitle")}
        </p>
      </div>

      {/* --- Thinking levels --------------------------------------------- */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BrainCircuit className="size-4.5" />
            </span>
            <h2 className="text-lg font-semibold">
              {t("adminThinkingLevels.title")}
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminThinkingLevels.subtitle")}
          </p>
        </div>

        {levelsFetchError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5" /> {levelsFetchError}
          </div>
        )}

        {isLoadingLevels ? (
          <div className="py-12 text-center text-muted-foreground">
            <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
            {t("adminThinkingLevels.loading")}
          </div>
        ) : levels.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            {t("adminThinkingLevels.empty")}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {levels.map((level) => {
              // Matches the LABEL by targetWords first (same as the edit
              // form) — no longer infers the label from maxOutputTokens
              // (used to genuinely drift when the token ceiling was
              // adjusted by hand for extra safety without changing
              // targetWords). The displayed word count always comes
              // directly from level.targetWords.
              const preset = LENGTH_PRESETS[presetIndexForLevel(level)];
              return (
                <div
                  key={level.id}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium">
                        {level.isDefault && (
                          <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />
                        )}
                        <span className="truncate">{level.labelVi}</span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {level.labelEn}
                      </p>
                    </div>
                    <Badge
                      variant={level.isActive ? "outline" : "destructive"}
                      className={
                        level.isActive
                          ? "shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : "shrink-0"
                      }
                    >
                      {level.isActive
                        ? t("common.statusActive")
                        : t("adminThinkingLevels.statusDisabled")}
                    </Badge>
                  </div>

                  <p className="text-sm text-muted-foreground">
                    {t("adminThinkingLevels.lengthLabel")}: {t(preset.labelKey)}{" "}
                    (~{level.targetWords} {t("adminThinkingLevels.wordsUnit")})
                  </p>

                  <div className="mt-auto flex justify-end gap-1.5 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(level)}
                    >
                      <Pencil className="mr-1.5 size-3.5" />
                      {t("adminThinkingLevels.editTitle")}
                    </Button>
                    {level.isActive && (
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="border-destructive/25 bg-destructive/5 text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeletingLevel(level)}
                        title={t("adminThinkingLevels.disableAction")}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="my-10 border-t" />

      {/* --- Gemini provider source ---------------------------------------- */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Cloud className="size-4.5" />
            </span>
            <h2 className="text-lg font-semibold">
              {t("adminGeminiProvider.title")}
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminGeminiProvider.subtitle")}
          </p>
        </div>

        {providerFetchError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5" /> {providerFetchError}
          </div>
        )}

        {isLoadingProvider ? (
          <div className="py-12 text-center text-muted-foreground">
            <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
            {t("adminGeminiProvider.loading")}
          </div>
        ) : (
          selectedProvider && (
            <div className="space-y-4">
              {providerSaveError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" /> {providerSaveError}
                </div>
              )}
              {providerSavedJustNow && !hasUnsavedProviderChange && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <CheckCircle2 className="size-4 shrink-0" />
                  {t("adminGeminiProvider.saveSuccess")}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {PROVIDER_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = selectedProvider === option.value;
                  const modelIdValue =
                    option.value === "ai_studio"
                      ? aiStudioModelId
                      : vertexAiModelId;
                  const currentModel = geminiModels.find(
                    (m) => m.id === modelIdValue,
                  );
                  return (
                    <div
                      key={option.value}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-4 transition-colors",
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border hover:border-primary/40",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectProvider(option.value)}
                        disabled={isSavingProvider}
                        className="flex flex-col gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "flex size-9 items-center justify-center rounded-full",
                              isSelected
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            <Icon className="size-4.5" />
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="size-5 text-primary" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium">{t(option.labelKey)}</div>
                          {/* min-h reserves room for 2 lines — the AI Studio
                          (1 line) and Vertex AI (2 lines) descriptions
                          differ in length, without min-h the model
                          selector below would end up misaligned between
                          the two cards. */}
                          <p className="mt-1 min-h-8 text-xs text-muted-foreground">
                            {t(option.descriptionKey)}
                          </p>
                        </div>
                      </button>

                      <div
                        className="space-y-1.5 border-t pt-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Label
                          htmlFor={`model-${option.value}`}
                          className="text-xs text-muted-foreground"
                        >
                          {t("adminGeminiProvider.modelLabel")}
                        </Label>
                        <Select
                          value={modelIdValue !== null ? String(modelIdValue) : ""}
                          onValueChange={(value) =>
                            value && handleModelChange(option.value, value)
                          }
                          disabled={isSavingProvider}
                        >
                          <SelectTrigger
                            id={`model-${option.value}`}
                            className="w-full font-mono text-sm"
                          >
                            <SelectValue>{currentModel?.name}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {geminiModels.map((model) => (
                              <SelectItem
                                key={model.id}
                                value={String(model.id)}
                                // The currently assigned model stays
                                // pickable even when soft-disabled (it's
                                // already the active value, re-selecting
                                // it is a no-op) — only OTHER disabled
                                // models are blocked from being picked as
                                // a NEW choice.
                                disabled={
                                  !model.isActive && model.id !== modelIdValue
                                }
                                className={cn(
                                  "font-mono",
                                  !model.isActive && "text-muted-foreground",
                                )}
                              >
                                {model.name}
                                {!model.isActive &&
                                  ` (${t("adminGeminiProvider.modelDisabledSuffix")})`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {modelsFetchError && (
                          <p className="text-xs text-destructive">
                            {modelsFetchError}
                          </p>
                        )}
                        {currentModel && !currentModel.isActive && (
                          <p className="text-xs text-amber-600 dark:text-amber-400">
                            {t("adminGeminiProvider.modelDisabledWarning")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={handleSaveProvider}
                  disabled={isSavingProvider || !hasUnsavedProviderChange}
                >
                  {isSavingProvider && (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  )}
                  {t("adminGeminiProvider.saveButton")}
                </Button>
              </div>
            </div>
          )
        )}
      </section>

      <Dialog
        open={!!editingLevel}
        onOpenChange={(open) => !open && handleCloseModal()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminThinkingLevels.editTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminThinkingLevels.formDescription")}
            </DialogDescription>
          </DialogHeader>

          {form && (
            <form
              id="thinking-level-form"
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {formError && (
                <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}

              {/* Each column bottom-aligned: a label that wraps to two
                  lines ("Display name (Vietnamese)") no longer pushes its
                  input below the other one. */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-end gap-2">
                  <Label htmlFor="labelVi">
                    {t("adminThinkingLevels.labelViLabel")}
                  </Label>
                  <Input
                    id="labelVi"
                    required
                    value={form.labelVi}
                    onChange={(e) =>
                      setForm((f) => f && { ...f, labelVi: e.target.value })
                    }
                    disabled={isSubmitting}
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <Label htmlFor="labelEn">
                    {t("adminThinkingLevels.labelEnLabel")}
                  </Label>
                  <Input
                    id="labelEn"
                    required
                    value={form.labelEn}
                    onChange={(e) =>
                      setForm((f) => f && { ...f, labelEn: e.target.value })
                    }
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="length">
                  {t("adminThinkingLevels.lengthLabel")}
                </Label>
                <div className="text-center text-sm">
                  <span className="font-medium text-primary">
                    {t(LENGTH_PRESETS[form.lengthPresetIndex].labelKey)}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    (~{LENGTH_PRESETS[form.lengthPresetIndex].words}{" "}
                    {t("adminThinkingLevels.wordsUnit")})
                  </span>
                </div>
                <input
                  id="length"
                  type="range"
                  min={0}
                  max={LENGTH_PRESETS.length - 1}
                  step={1}
                  value={form.lengthPresetIndex}
                  onChange={(e) =>
                    setForm(
                      (f) =>
                        f && {
                          ...f,
                          lengthPresetIndex: Number(e.target.value),
                        },
                    )
                  }
                  disabled={isSubmitting}
                  className="w-full accent-primary"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  {LENGTH_PRESETS.map((preset, index) => (
                    <span
                      key={preset.tokens}
                      className={
                        index === form.lengthPresetIndex
                          ? "font-medium text-foreground"
                          : undefined
                      }
                    >
                      {t(preset.labelKey)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>{t("adminThinkingLevels.geminiThinkingLabel")}</Label>
                {/* "Automatic" (the model decides) on its own row, Gemini's
                    four levels in four columns under it: five in one row
                    overflowed the modal ("Automatic", "Trung bình"). */}
                <div className="grid">
                  {renderGeminiThinkingOption(GEMINI_THINKING_OPTIONS[0])}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {GEMINI_THINKING_OPTIONS.slice(1).map(
                    renderGeminiThinkingOption,
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("adminThinkingLevels.geminiThinkingHint")}
                </p>
              </div>

              <div className="space-y-2">
                <Label>{t("adminThinkingLevels.styleKeyLabel")}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {STYLE_OPTIONS.map((option) => {
                    const isSelected = form.styleKey === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() =>
                          setForm((f) => f && { ...f, styleKey: option.value })
                        }
                        disabled={isSubmitting}
                        className={cn(
                          "rounded-lg border px-3 py-2.5 text-center text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                          isSelected
                            ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                            : "border-border hover:border-primary/40 hover:bg-accent/40",
                        )}
                      >
                        {t(option.labelKey)}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("adminThinkingLevels.styleKeyHint")}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-border"
                    checked={form.isDefault}
                    onChange={(e) =>
                      setForm(
                        (f) => f && { ...f, isDefault: e.target.checked },
                      )
                    }
                    disabled={isSubmitting}
                  />
                  {t("adminThinkingLevels.isDefaultLabel")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-border"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm(
                        (f) => f && { ...f, isActive: e.target.checked },
                      )
                    }
                    disabled={isSubmitting}
                  />
                  {t("adminThinkingLevels.isActiveLabel")}
                </label>
              </div>
            </form>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseModal}
              disabled={isSubmitting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="thinking-level-form"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {t("adminThinkingLevels.saveButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingLevel}
        onOpenChange={(open) => !open && setDeletingLevel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("adminThinkingLevels.disableDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminThinkingLevels.disableDialogDescPrefix")}{" "}
              <strong>{deletingLevel?.labelVi}</strong>{" "}
              {t("adminThinkingLevels.disableDialogDescSuffix")}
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
              {t("adminThinkingLevels.disableConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
