"use client";

import { AlertCircle, Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as thinkingLevelService from "@/services/thinking-level.service";
import type { ThinkingLevelOption } from "@/types/chat";

interface FormState {
  key: string;
  labelVi: string;
  labelEn: string;
  thinkingBudget: string;
  maxOutputTokens: string;
  sortOrder: string;
  isDefault: boolean;
  isActive: boolean;
  promptGuidance: string;
}

const EMPTY_FORM: FormState = {
  key: "",
  labelVi: "",
  labelEn: "",
  thinkingBudget: "1024",
  maxOutputTokens: "2048",
  sortOrder: "0",
  isDefault: false,
  isActive: true,
  promptGuidance: "",
};

function toFormState(level: ThinkingLevelOption): FormState {
  return {
    key: level.key,
    labelVi: level.labelVi,
    labelEn: level.labelEn,
    thinkingBudget: String(level.thinkingBudget),
    maxOutputTokens: String(level.maxOutputTokens),
    sortOrder: String(level.sortOrder),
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<ThinkingLevelOption | null>(
    null,
  );
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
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

  const handleOpenCreate = () => {
    setEditingLevel(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (level: ThinkingLevelOption) => {
    setEditingLevel(level);
    setForm(toFormState(level));
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const thinkingBudget = Number(form.thinkingBudget);
    const maxOutputTokens = Number(form.maxOutputTokens);
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(thinkingBudget) || thinkingBudget < 0) {
      setFormError(t("adminThinkingLevels.invalidBudget"));
      return;
    }
    if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 1) {
      setFormError(t("adminThinkingLevels.invalidMaxOutputTokens"));
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingLevel) {
        await thinkingLevelService.updateThinkingLevel(editingLevel.id, {
          labelVi: form.labelVi,
          labelEn: form.labelEn,
          thinkingBudget,
          maxOutputTokens,
          sortOrder,
          isDefault: form.isDefault,
          isActive: form.isActive,
          promptGuidance: form.promptGuidance,
        });
      } else {
        await thinkingLevelService.createThinkingLevel({
          key: form.key,
          labelVi: form.labelVi,
          labelEn: form.labelEn,
          thinkingBudget,
          maxOutputTokens,
          sortOrder,
          isDefault: form.isDefault,
          promptGuidance: form.promptGuidance,
        });
      }
      setIsModalOpen(false);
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
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            {t("adminThinkingLevels.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminThinkingLevels.subtitle")}
          </p>
        </div>

        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger render={<Button onClick={handleOpenCreate} />}>
            <Plus className="w-4 h-4 mr-2" />
            {t("adminThinkingLevels.addButton")}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingLevel
                  ? t("adminThinkingLevels.editTitle")
                  : t("adminThinkingLevels.addTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("adminThinkingLevels.formDescription")}
              </DialogDescription>
            </DialogHeader>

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

              {!editingLevel && (
                <div className="space-y-2">
                  <Label htmlFor="key">{t("adminThinkingLevels.keyLabel")}</Label>
                  <Input
                    id="key"
                    required
                    value={form.key}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, key: e.target.value }))
                    }
                    placeholder="ultra"
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("adminThinkingLevels.keyHint")}
                  </p>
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
                      setForm((f) => ({ ...f, labelVi: e.target.value }))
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
                      setForm((f) => ({ ...f, labelEn: e.target.value }))
                    }
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="thinkingBudget">
                    {t("adminThinkingLevels.budgetLabel")}
                  </Label>
                  <Input
                    id="thinkingBudget"
                    type="number"
                    min={0}
                    max={32768}
                    required
                    value={form.thinkingBudget}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        thinkingBudget: e.target.value,
                      }))
                    }
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("adminThinkingLevels.budgetHint")}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxOutputTokens">
                    {t("adminThinkingLevels.maxOutputTokensLabel")}
                  </Label>
                  <Input
                    id="maxOutputTokens"
                    type="number"
                    min={1}
                    max={65536}
                    required
                    value={form.maxOutputTokens}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        maxOutputTokens: e.target.value,
                      }))
                    }
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("adminThinkingLevels.maxOutputTokensHint")}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sortOrder">
                  {t("adminThinkingLevels.sortOrderLabel")}
                </Label>
                <Input
                  id="sortOrder"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, sortOrder: e.target.value }))
                  }
                  disabled={isSubmitting}
                />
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
                    setForm((f) => ({
                      ...f,
                      promptGuidance: e.target.value,
                    }))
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
                      setForm((f) => ({ ...f, isDefault: e.target.checked }))
                    }
                    disabled={isSubmitting}
                  />
                  {t("adminThinkingLevels.isDefaultLabel")}
                </label>
                {editingLevel && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-border"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, isActive: e.target.checked }))
                      }
                      disabled={isSubmitting}
                    />
                    {t("adminThinkingLevels.isActiveLabel")}
                  </label>
                )}
              </div>
            </form>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" form="thinking-level-form" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingLevel
                  ? t("adminThinkingLevels.saveButton")
                  : t("adminThinkingLevels.addButton")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {fetchError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {fetchError}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("adminThinkingLevels.colLabel")}</TableHead>
              <TableHead>{t("adminThinkingLevels.colKey")}</TableHead>
              <TableHead>{t("adminThinkingLevels.colBudget")}</TableHead>
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead className="text-right">
                {t("common.actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center">
                  <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
                  {t("adminThinkingLevels.loading")}
                </TableCell>
              </TableRow>
            ) : levels.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-12 text-center text-muted-foreground"
                >
                  {t("adminThinkingLevels.empty")}
                </TableCell>
              </TableRow>
            ) : (
              levels.map((level) => (
                <TableRow key={level.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-1.5">
                      {level.isDefault && (
                        <Star className="size-3.5 fill-amber-400 text-amber-400" />
                      )}
                      {level.labelVi}
                      <span className="text-muted-foreground">
                        / {level.labelEn}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {level.key}
                  </TableCell>
                  <TableCell className="tabular-nums text-sm">
                    <span title={t("adminThinkingLevels.budgetLabel")}>
                      {level.thinkingBudget}
                    </span>
                    {" / "}
                    <span title={t("adminThinkingLevels.maxOutputTokensLabel")}>
                      {level.maxOutputTokens}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={level.isActive ? "outline" : "destructive"}
                      className={
                        level.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : undefined
                      }
                    >
                      {level.isActive
                        ? t("common.statusActive")
                        : t("adminThinkingLevels.statusDisabled")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={() => handleOpenEdit(level)}
                        title={t("adminThinkingLevels.editTitle")}
                      >
                        <Pencil className="size-4" />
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
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
