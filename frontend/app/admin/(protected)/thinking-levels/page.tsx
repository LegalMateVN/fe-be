"use client";

import { AlertCircle, Loader2, Pencil, Star, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as thinkingLevelService from "@/services/thinking-level.service";
import type { ThinkingLevelOption } from "@/types/chat";
import type { TranslationKey } from "@/lib/i18n/translations";

// 4 nấc độ dài câu trả lời — ẩn hẳn khái niệm "token" khỏi admin (không rành
// kỹ thuật), chỉ hiện nhãn + ước lượng số từ. Giá trị maxOutputTokens khớp
// ĐÚNG dữ liệu hiện có trong DB trước khi redesign (low=1024, medium=2048,
// high=8192) nên mở sửa 1 mức có sẵn không bị "nhảy" sang giá trị khác
// ngoài ý muốn — mỗi mốc đều là luỹ thừa 2 của 1024 nên quy đổi ngược bằng
// log2 (xem presetIndexForTokens).
const LENGTH_PRESETS: {
  tokens: number;
  words: number;
  labelKey: TranslationKey;
}[] = [
  { tokens: 1024, words: 150, labelKey: "adminThinkingLevels.presetShort" },
  { tokens: 2048, words: 300, labelKey: "adminThinkingLevels.presetBalanced" },
  { tokens: 4096, words: 600, labelKey: "adminThinkingLevels.presetDetailed" },
  {
    tokens: 8192,
    words: 1200,
    labelKey: "adminThinkingLevels.presetVeryDetailed",
  },
];

function presetIndexForTokens(maxOutputTokens: number): number {
  const index = Math.round(Math.log2(Math.max(maxOutputTokens, 1) / 1024));
  return Math.min(LENGTH_PRESETS.length - 1, Math.max(0, index));
}

interface FormState {
  labelVi: string;
  labelEn: string;
  lengthPresetIndex: number;
  isDefault: boolean;
  isActive: boolean;
  promptGuidance: string;
}

function toFormState(level: ThinkingLevelOption): FormState {
  return {
    labelVi: level.labelVi,
    labelEn: level.labelEn,
    lengthPresetIndex: presetIndexForTokens(level.maxOutputTokens),
    isDefault: level.isDefault,
    isActive: level.isActive,
    promptGuidance: level.promptGuidance ?? "",
  };
}

export default function ThinkingLevelsManagementPage() {
  const { t } = useTranslation();

  const [levels, setLevels] = useState<ThinkingLevelOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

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
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = await thinkingLevelService.getAllThinkingLevels();
      setLevels(data.slice().sort((a, b) => a.sortOrder - b.sortOrder));
    } catch (err: unknown) {
      setFetchError(
        getApiErrorMessage(err) || t("adminThinkingLevels.fetchError"),
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLevels();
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
        isDefault: form.isDefault,
        isActive: form.isActive,
        promptGuidance: form.promptGuidance,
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
      setFetchError(
        getApiErrorMessage(err) || t("adminThinkingLevels.deleteError"),
      );
      setDeletingLevel(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">
          {t("adminThinkingLevels.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminThinkingLevels.subtitle")}
        </p>
      </div>

      {fetchError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {fetchError}
        </div>
      )}

      {isLoading ? (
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
            const preset =
              LENGTH_PRESETS[presetIndexForTokens(level.maxOutputTokens)];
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
                  (~{preset.words} {t("adminThinkingLevels.wordsUnit")})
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
                <Label htmlFor="promptGuidance">
                  {t("adminThinkingLevels.promptGuidanceLabel")}
                </Label>
                <Textarea
                  id="promptGuidance"
                  rows={3}
                  value={form.promptGuidance}
                  onChange={(e) =>
                    setForm(
                      (f) => f && { ...f, promptGuidance: e.target.value },
                    )
                  }
                  placeholder={t(
                    "adminThinkingLevels.promptGuidancePlaceholder",
                  )}
                  disabled={isSubmitting}
                />
                <p className="text-xs text-muted-foreground">
                  {t("adminThinkingLevels.promptGuidanceHint")}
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
