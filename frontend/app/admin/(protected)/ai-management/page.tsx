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
import * as geminiProviderService from "@/services/gemini-provider.service";
import type { GeminiProvider } from "@/services/gemini-provider.service";
import type { ResponseStyle, ThinkingLevelOption } from "@/types/chat";
import type { TranslationKey } from "@/lib/i18n/translations";

// 5 nấc độ dài câu trả lời — ẩn hẳn khái niệm "token" khỏi admin (không rành
// kỹ thuật), chỉ hiện nhãn + ước lượng số từ. `words` (targetWords) là thứ
// THỰC SỰ điều khiển độ dài câu trả lời (gửi trực tiếp cho AI service, xem
// GenerationService._build_length_guidance) — `tokens` (maxOutputTokens)
// giờ chỉ là trần AN TOÀN đứng sau (thinking_config luôn AUTOMATIC). Đã
// benchmark thật: sàn tối thiểu an toàn là 4096, và thinking tự động có thể
// ăn gần hết trần ở các mốc dài (vd 1200 từ từng ghi nhận thinking dùng
// 15728/16384 token — 96% trần cũ) nên trần các mốc trên không còn tăng đúng
// luỹ thừa 2 nữa (mốc 900 từ dùng 24576, không phải 16384*2) — presetIndexForTokens
// vì vậy không còn suy ngược bằng log2 được nữa, phải tìm mốc khớp gần nhất.
//
// `words` giảm ~1/3 mỗi mốc so với trước (150/300/600/900/1200 -> 100/200/
// 400/600/800) — đo thật xác nhận targetWords ảnh hưởng trực tiếp tới thời
// gian "generate" kể cả khi thinking_config vẫn AUTOMATIC: cùng dạng câu
// hỏi, mức 150 từ mất ~13s, mức 300 từ mất ~21-26s (xem
// latency-optimization-notes.md, repo ai). `tokens` GIỮ NGUYÊN không đổi
// theo — targetWords thấp hơn với cùng trần rộng chỉ CÀNG an toàn hơn cho
// rủi ro cắt cụt câu trả lời, không phải rủi ro ngược lại. Dữ liệu DB hiện
// có (key=low/medium/high) được đồng bộ theo mốc mới qua migration
// 1700000000025-ReduceThinkingLevelTargetWords (backend).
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

  // Không khớp chính xác (dữ liệu chỉnh tay qua API, không qua UI này) —
  // chọn mốc có tokens gần nhất thay vì suy ngược bằng công thức, vì các mốc
  // không còn cách đều theo luỹ thừa 2 (xem comment LENGTH_PRESETS).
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

// targetWords không phải luôn khớp ĐÚNG preset ứng với maxOutputTokens hiện
// tại (vd chỉnh tay trần token riêng để dư headroom an toàn, không đổi
// targetWords) — tìm preset khớp ĐÚNG số từ trước, chỉ fallback sang suy từ
// token nếu không khớp preset nào (dữ liệu tuỳ chỉnh tay qua API).
function presetIndexForLevel(level: ThinkingLevelOption): number {
  const byWords = LENGTH_PRESETS.findIndex((p) => p.words === level.targetWords);
  return byWords !== -1 ? byWords : presetIndexForTokens(level.maxOutputTokens);
}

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
}

function toFormState(level: ThinkingLevelOption): FormState {
  return {
    labelVi: level.labelVi,
    labelEn: level.labelEn,
    lengthPresetIndex: presetIndexForLevel(level),
    isDefault: level.isDefault,
    isActive: level.isActive,
    styleKey: level.styleKey,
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

// Danh sách model cố định cho dropdown — cập nhật tay khi Google ra model
// mới (không phải text tự do nữa, tránh gõ sai tên model).
const MODEL_OPTIONS = [
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
];

// Vertex AI Model Optimizer — endpoint ĐẶC BIỆT (không phải tên model cố
// định) tự chọn model Gemini phù hợp nhất (Pro/Flash...) cho TỪNG câu hỏi
// theo cân bằng chất lượng/chi phí (xem GenerationService._model_selection_config
// bên AI service) — CHỈ Vertex AI hỗ trợ, AI Studio không có, nên chỉ thêm
// lựa chọn này vào dropdown của thẻ Vertex AI.
const VERTEX_AUTO_MODEL = "model-optimizer-exp-04-09";

// Google chưa cấp quyền dùng Model Optimizer cho project này (đã test thật:
// lỗi 404 "not found or your project does not have access to it" ở mọi
// vùng) — đang chờ duyệt allowlist. Tạm ẩn khỏi dropdown để tránh admin chọn
// nhầm rồi gặp lỗi; bật lại (true) ngay khi được Google cấp quyền, không
// cần sửa gì khác.
const VERTEX_AUTO_MODEL_AVAILABLE = false;

export default function AiManagementPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("adminAiManagement.title")} · LegalMateVN Admin`);

  // --- Mức độ suy nghĩ ---------------------------------------------------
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

  // --- Nguồn gọi Gemini ----------------------------------------------------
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
  // Model Gemini dùng để trả lời, RIÊNG theo từng provider — draft (đang
  // gõ) và saved (đã lưu) tách riêng giống provider ở trên, để phát hiện
  // "có thay đổi chưa lưu" đúng cho cả model lẫn provider.
  const [aiStudioModel, setAiStudioModel] = useState("");
  const [vertexAiModel, setVertexAiModel] = useState("");
  const [savedAiStudioModel, setSavedAiStudioModel] = useState("");
  const [savedVertexAiModel, setSavedVertexAiModel] = useState("");

  const loadProviderSetting = async () => {
    setIsLoadingProvider(true);
    setProviderFetchError(null);
    try {
      const setting = await geminiProviderService.getGeminiProviderSetting();
      setCurrentProvider(setting.provider);
      setSelectedProvider(setting.provider);
      setAiStudioModel(setting.aiStudioModel);
      setSavedAiStudioModel(setting.aiStudioModel);
      setVertexAiModel(setting.vertexAiModel);
      setSavedVertexAiModel(setting.vertexAiModel);
    } catch (err: unknown) {
      setProviderFetchError(
        getApiErrorMessage(err) || t("adminGeminiProvider.fetchError"),
      );
    } finally {
      setIsLoadingProvider(false);
    }
  };

  useEffect(() => {
    loadLevels();
    loadProviderSetting();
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
    if (provider === "ai_studio") {
      setAiStudioModel(value);
    } else {
      setVertexAiModel(value);
    }
    setProviderSavedJustNow(false);
  };

  const handleSaveProvider = async () => {
    if (!selectedProvider || !hasUnsavedProviderChange) return;

    setProviderSaveError(null);
    setProviderSavedJustNow(false);
    setIsSavingProvider(true);
    try {
      const setting = await geminiProviderService.updateGeminiProviderSetting({
        provider: selectedProvider,
        aiStudioModel,
        vertexAiModel,
      });
      setCurrentProvider(setting.provider);
      setSelectedProvider(setting.provider);
      setAiStudioModel(setting.aiStudioModel);
      setSavedAiStudioModel(setting.aiStudioModel);
      setVertexAiModel(setting.vertexAiModel);
      setSavedVertexAiModel(setting.vertexAiModel);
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
      aiStudioModel !== savedAiStudioModel ||
      vertexAiModel !== savedVertexAiModel);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{t("adminAiManagement.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminAiManagement.subtitle")}
        </p>
      </div>

      {/* --- Mức độ suy nghĩ ------------------------------------------- */}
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
              // Khớp NHÃN theo targetWords trước (giống form sửa) — không
              // suy nhãn từ maxOutputTokens nữa (từng lệch thật khi chỉnh
              // trần token riêng để tăng an toàn mà không đổi targetWords).
              // Số từ hiển thị luôn lấy trực tiếp level.targetWords.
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

      {/* --- Nguồn gọi Gemini -------------------------------------------- */}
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
                  const modelValue =
                    option.value === "ai_studio" ? aiStudioModel : vertexAiModel;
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
                          {/* min-h dành sẵn chỗ cho 2 dòng — mô tả AI Studio
                          (1 dòng) và Vertex AI (2 dòng) dài ngắn khác nhau,
                          không có min-h thì phần chọn model bên dưới bị lệch
                          hàng giữa 2 thẻ. */}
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
                          value={modelValue}
                          onValueChange={(value) =>
                            value && handleModelChange(option.value, value)
                          }
                          disabled={isSavingProvider}
                        >
                          <SelectTrigger
                            id={`model-${option.value}`}
                            className="w-full font-mono text-sm"
                          >
                            <SelectValue>
                              {modelValue === VERTEX_AUTO_MODEL
                                ? t("adminGeminiProvider.modelAutoLabel")
                                : modelValue}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {option.value === "vertex_ai" &&
                              VERTEX_AUTO_MODEL_AVAILABLE && (
                                <SelectItem
                                  value={VERTEX_AUTO_MODEL}
                                  className="font-sans"
                                >
                                  {t("adminGeminiProvider.modelAutoLabel")}
                                </SelectItem>
                              )}
                            {MODEL_OPTIONS.map((name) => (
                              <SelectItem
                                key={name}
                                value={name}
                                className="font-mono"
                              >
                                {name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {option.value === "vertex_ai" &&
                          modelValue === VERTEX_AUTO_MODEL && (
                            <p className="text-xs text-muted-foreground">
                              {t("adminGeminiProvider.modelAutoHint")}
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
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
                <div className="space-y-2">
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
