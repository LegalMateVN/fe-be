"use client";

import { AlertCircle, Eye, EyeOff, Loader2, Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as practiceAreaService from "@/services/practice-area.service";
import type { PracticeArea, PracticeAreaPayload } from "@/types/practice-area";

// Must match the backend's slug rule (CreatePracticeAreaDto).
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COLUMN_COUNT = 5;

interface FormState {
  name: string;
  nameEn: string;
  slug: string;
  description: string;
  sortOrder: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  nameEn: "",
  slug: "",
  description: "",
  sortOrder: "0",
};

// "Hôn nhân và gia đình" → "hon-nhan-va-gia-dinh".
function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function PracticeAreasPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("adminPracticeAreas.title")} · LegalMateVN Admin`);

  const [areas, setAreas] = useState<PracticeArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // undefined = dialog closed, null = creating, an area = editing it.
  const [editing, setEditing] = useState<PracticeArea | null | undefined>();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugEdited, setSlugEdited] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadAreas = async () => {
    setIsLoading(true);
    try {
      setAreas(await practiceAreaService.getAllPracticeAreas());
      setError(null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminPracticeAreas.fetchError"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => void loadAreas());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSlugEdited(false);
    setFormError(null);
  };

  const openEdit = (area: PracticeArea) => {
    setEditing(area);
    setForm({
      name: area.name,
      nameEn: area.nameEn,
      slug: area.slug,
      description: area.description ?? "",
      sortOrder: String(area.sortOrder),
    });
    setSlugEdited(true);
    setFormError(null);
  };

  const handleNameChange = (name: string) => {
    setForm((f) => ({ ...f, name, slug: slugEdited ? f.slug : slugify(name) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sortOrder = Number(form.sortOrder);
    if (!form.name.trim() || !form.nameEn.trim()) {
      setFormError(t("adminPracticeAreas.requiredError"));
      return;
    }
    if (!SLUG_RE.test(form.slug)) {
      setFormError(t("adminPracticeAreas.slugError"));
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setFormError(t("adminPracticeAreas.sortOrderError"));
      return;
    }

    const payload: PracticeAreaPayload = {
      name: form.name.trim(),
      nameEn: form.nameEn.trim(),
      slug: form.slug,
      // Always sent (possibly empty) so clearing the field on edit sticks.
      description: form.description.trim(),
      sortOrder,
    };

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await practiceAreaService.updatePracticeArea(editing.id, payload);
      } else {
        await practiceAreaService.createPracticeArea(payload);
      }
      setEditing(undefined);
      await loadAreas();
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err) || t("adminPracticeAreas.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (area: PracticeArea) => {
    setTogglingId(area.id);
    try {
      const updated = await practiceAreaService.updatePracticeArea(area.id, {
        isActive: !area.isActive,
      });
      setAreas((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setError(null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminPracticeAreas.saveError"));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("adminPracticeAreas.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminPracticeAreas.subtitle")}
          </p>
        </div>
        <Button onClick={openCreate} className="h-10">
          <Plus className="size-4" />
          {t("adminPracticeAreas.addButton")}
        </Button>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("adminPracticeAreas.colName")}</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>{t("adminPracticeAreas.colSortOrder")}</TableHead>
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-12 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-primary" />
                </TableCell>
              </TableRow>
            ) : areas.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={COLUMN_COUNT}
                  className="py-12 text-center text-muted-foreground"
                >
                  {t("adminPracticeAreas.empty")}
                </TableCell>
              </TableRow>
            ) : (
              areas.map((area) => (
                <TableRow key={area.id} className={area.isActive ? undefined : "opacity-60"}>
                  <TableCell>
                    <div className="font-medium">{area.name}</div>
                    <div className="text-xs text-muted-foreground">{area.nameEn}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{area.slug}</TableCell>
                  <TableCell className="tabular-nums">{area.sortOrder}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {area.isActive
                        ? t("adminPracticeAreas.statusVisible")
                        : t("adminPracticeAreas.statusHidden")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(area)}
                        title={t("adminPracticeAreas.editTitle")}
                        aria-label={t("adminPracticeAreas.editTitle")}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleToggleActive(area)}
                        disabled={togglingId === area.id}
                        title={
                          area.isActive
                            ? t("adminPracticeAreas.hideTitle")
                            : t("adminPracticeAreas.showTitle")
                        }
                        aria-label={
                          area.isActive
                            ? t("adminPracticeAreas.hideTitle")
                            : t("adminPracticeAreas.showTitle")
                        }
                      >
                        {area.isActive ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("adminPracticeAreas.hideHint")}</p>

      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t("adminPracticeAreas.editTitle")
                : t("adminPracticeAreas.addButton")}
            </DialogTitle>
            <DialogDescription>{t("adminPracticeAreas.formDescription")}</DialogDescription>
          </DialogHeader>

          <form id="practice-area-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <p>{formError}</p>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="area-name">{t("adminPracticeAreas.nameLabel")}</Label>
                <Input
                  id="area-name"
                  value={form.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  maxLength={100}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="area-name-en">{t("adminPracticeAreas.nameEnLabel")}</Label>
                <Input
                  id="area-name-en"
                  value={form.nameEn}
                  onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
                  maxLength={100}
                  disabled={isSaving}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <div className="space-y-2">
                <Label htmlFor="area-slug">Slug</Label>
                <Input
                  id="area-slug"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setForm((f) => ({ ...f, slug: e.target.value }));
                  }}
                  maxLength={100}
                  disabled={isSaving}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="area-sort-order">
                  {t("adminPracticeAreas.colSortOrder")}
                </Label>
                <Input
                  id="area-sort-order"
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                  disabled={isSaving}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="area-description">
                {t("adminPracticeAreas.descriptionLabel")}
              </Label>
              <Textarea
                id="area-description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                maxLength={1000}
                rows={3}
                disabled={isSaving}
              />
            </div>
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(undefined)}
              disabled={isSaving}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="practice-area-form" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("adminPracticeAreas.saveButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
