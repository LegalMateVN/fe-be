"use client";

import {
  AlertCircle,
  CalendarDays,
  Clock,
  Eye,
  Info,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { practiceAreaName } from "@/components/home/home-shared";
import { LawyerServiceDialog } from "@/components/lawyer/lawyer-service-dialog";
import { ServiceChannels } from "@/components/lawyer-page/lawyer-page-details";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { youReceiveText } from "@/lib/new-lawyer-fee";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as lawyerService from "@/services/lawyer.service";
import type { MyLawyerService, MyServicesResponse } from "@/types/lawyer";

export default function LawyerServicesPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("lawyerServices.title")} · LegalMateVN`);

  const [data, setData] = useState<MyServicesResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // undefined = dialog closed, null = adding, a service = editing it.
  const [editing, setEditing] = useState<MyLawyerService | null | undefined>();
  const [deleting, setDeleting] = useState<MyLawyerService | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await lawyerService.getMyServices());
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(getApiErrorMessage(err) || t("lawyerServices.loadError"));
    }
    // t only changes with the locale; reloading then isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const handleToggle = async (service: MyLawyerService, isActive: boolean) => {
    setTogglingId(service.id);
    setActionError(null);
    try {
      setData(await lawyerService.updateService(service.id, { isActive }));
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("lawyerServices.toggleError"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      setData(await lawyerService.deleteService(deleting.id));
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("lawyerServices.deleteError"));
    } finally {
      setIsDeleting(false);
      setDeleting(null);
    }
  };

  if (loadError && !data) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
        <AlertCircle className="size-5" /> {loadError}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("lawyerServices.loading")}
      </div>
    );
  }

  const canAdd = data.practiceAreas.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("lawyerServices.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("lawyerServices.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/lawyer/preview?from=/lawyer/services"
            className={buttonVariants({ variant: "outline", className: "h-9" })}
          >
            <Eye className="size-4" />
            {t("lawyerNav.preview")}
          </Link>
          <Button onClick={() => setEditing(null)} disabled={!canAdd} className="h-9">
            <Plus className="size-4" />
            {t("lawyerServices.addButton")}
          </Button>
        </div>
      </div>

      {!data.isListed && (
        <Notice tone="warning">{t("lawyerServices.notListed")}</Notice>
      )}
      {!canAdd && (
        <Notice tone="warning">
          {t("lawyerServices.noPracticeAreas")}{" "}
          <Link href="/lawyer/profile" className="font-medium underline underline-offset-2">
            {t("lawyerNav.profile")}
          </Link>
        </Notice>
      )}
      <Notice tone="muted">
        {interpolate(t("lawyerServices.rules"), {
          min: formatVnd(data.rules.minServicePrice, locale),
          max: formatVnd(data.rules.maxServicePrice, locale),
          step: data.rules.slotStepMinutes,
          fee: data.rules.platformFeePercent,
        })}
      </Notice>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          {actionError}
        </div>
      )}

      {data.services.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          {t("lawyerServices.empty")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {data.services.map((service) => {
            return (
              <li
                key={service.id}
                data-testid="lawyer-service"
                className={cn(
                  "rounded-lg border bg-card p-4 shadow-sm transition-opacity",
                  !service.isActive && "bg-muted/50",
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className={cn("min-w-0 flex-1", !service.isActive && "opacity-60")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{service.name}</h2>
                      {!service.isActive && (
                        <Badge variant="outline">{t("lawyerServices.inactive")}</Badge>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span>{practiceAreaName(service.practiceArea, locale)}</span>
                      <ServiceChannels allowsCall={service.allowsCall} t={t} />
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="size-3.5" />
                        {interpolate(t("lawyerPage.minutes"), { n: service.durationMinutes })}
                      </span>
                      {service.allowScheduled && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3.5" />
                          {t("lawyerServices.allowScheduled")}
                        </span>
                      )}
                      {service.allowInstant && (
                        <span className="inline-flex items-center gap-1">
                          <Zap className="size-3.5" />
                          {t("lawyerServices.allowInstant")}
                        </span>
                      )}
                    </div>
                    {service.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                        {service.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                    <span className="flex flex-col sm:items-end">
                      <span className="text-lg font-semibold whitespace-nowrap text-primary">
                        {formatVnd(service.price, locale)}
                      </span>
                      <span
                        className="text-xs text-muted-foreground sm:max-w-64 sm:text-right"
                        data-testid="service-you-receive"
                      >
                        {youReceiveText(service.price, data.rules, t, locale)}
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      <label className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
                        {togglingId === service.id && <Loader2 className="size-3.5 animate-spin" />}
                        <Switch
                          checked={service.isActive}
                          onCheckedChange={(value) => handleToggle(service, value)}
                          disabled={togglingId !== null}
                          aria-label={t("lawyerServices.toggleLabel")}
                        />
                      </label>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditing(service)}
                        title={t("lawyerServices.editAction")}
                        aria-label={t("lawyerServices.editAction")}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => {
                          setActionError(null);
                          setDeleting(service);
                        }}
                        title={t("lawyerServices.deleteAction")}
                        aria-label={t("lawyerServices.deleteAction")}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing !== undefined && (
        <LawyerServiceDialog
          service={editing}
          data={data}
          onClose={() => setEditing(undefined)}
          onSaved={(updated) => {
            setData(updated);
            setEditing(undefined);
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("lawyerServices.deleteDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleting?.name}</strong>. {t("lawyerServices.deleteDialogBody")}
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
              {t("lawyerServices.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Notice({ tone, children }: { tone: "warning" | "muted"; children: React.ReactNode }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        tone === "warning" && "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        tone === "muted" && "border bg-card text-muted-foreground",
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
