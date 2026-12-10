"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_TARGET_LABEL,
  auditActionText,
  auditDetailLines,
  auditRoleText,
  auditTargetText,
  vietnamDayEnd,
  vietnamDayStart,
} from "@/lib/audit-log";
import type { ExcelFilter } from "@/lib/excel-export";
import { auditLogsReport } from "@/lib/excel-reports/audit-logs";
import { formatDateTime } from "@/lib/lawyer";
import * as auditLogService from "@/services/audit-log.service";
import type {
  AuditLogActor,
  AuditLogEntry,
  AuditLogQuery,
  AuditTargetType,
} from "@/types/audit-log";

const SYSTEM = "system";

// Who did what with the money, and when (accountant-voucher.md § A3). Read
// only: the rows can't be changed, not even by the database's own user.
// The admin and the accountant both see all of it.
export default function AdminAuditLogsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("auditLog.title")} · LegalMateVN`);
  const exportExcel = useExcelExport();

  const [actors, setActors] = useState<AuditLogActor[]>([]);
  const [actor, setActor] = useState("all");
  const [action, setAction] = useState("all");
  const [target, setTarget] = useState("all");
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");

  useEffect(() => {
    auditLogService
      .getAuditLogActors()
      .then(setActors)
      .catch((err) => logStoreError("audit log actors", err));
  }, []);

  const query = useMemo<AuditLogQuery>(
    () => ({
      ...(actor === SYSTEM
        ? { system: "true" as const }
        : actor !== "all"
          ? { actorId: Number(actor) }
          : {}),
      ...(action !== "all" ? { action } : {}),
      ...(target !== "all" ? { targetType: target as AuditTargetType } : {}),
      ...(fromDay ? { from: vietnamDayStart(fromDay) } : {}),
      ...(toDay ? { to: vietnamDayEnd(toDay) } : {}),
    }),
    [actor, action, target, fromDay, toDay],
  );

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<AuditLogEntry>({
      queryFn: (params) =>
        auditLogService.getAuditLogs({ ...params, ...query }),
      deps: [query],
      limit: 20,
    });

  const actorOptions = [
    { value: "all", label: t("auditLog.filterActor") },
    ...actors.map((person) => ({
      value: String(person.id),
      label: `${person.name ?? person.email ?? person.id} (${auditRoleText(t, person.role)})`,
    })),
    { value: SYSTEM, label: t("auditLog.role.system") },
  ];
  const actionOptions = [
    { value: "all", label: t("auditLog.filterAction") },
    ...Object.keys(AUDIT_ACTION_LABEL).map((value) => ({
      value,
      label: auditActionText(t, value),
    })),
  ];
  const targetOptions = [
    { value: "all", label: t("auditLog.filterTarget") },
    ...Object.entries(AUDIT_TARGET_LABEL).map(([value, key]) => ({
      value,
      label: t(key),
    })),
  ];

  // The filters as words, for the block on top of the Excel file.
  const shownFilters: ExcelFilter[] = [
    ...(actor !== "all"
      ? [
          {
            label: t("auditLog.colActor"),
            value: actorOptions.find((o) => o.value === actor)?.label ?? actor,
          },
        ]
      : []),
    ...(action !== "all"
      ? [{ label: t("auditLog.colAction"), value: auditActionText(t, action) }]
      : []),
    ...(target !== "all"
      ? [
          {
            label: t("auditLog.colTarget"),
            value:
              targetOptions.find((o) => o.value === target)?.label ?? target,
          },
        ]
      : []),
    ...(fromDay ? [{ label: t("auditLog.from"), value: fromDay }] : []),
    ...(toDay ? [{ label: t("auditLog.to"), value: toDay }] : []),
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("auditLog.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("auditLog.subtitle")}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          label={t("auditLog.filterActor")}
          value={actor}
          onValueChange={setActor}
          options={actorOptions}
          className="w-52"
        />
        <FilterSelect
          label={t("auditLog.filterAction")}
          value={action}
          onValueChange={setAction}
          options={actionOptions}
          className="w-56"
        />
        <FilterSelect
          label={t("auditLog.filterTarget")}
          value={target}
          onValueChange={setTarget}
          options={targetOptions}
          className="w-44"
        />
        <div className="space-y-1">
          <Label htmlFor="audit-from" className="text-xs text-muted-foreground">
            {t("auditLog.from")}
          </Label>
          <Input
            id="audit-from"
            type="date"
            value={fromDay}
            max={toDay || undefined}
            onChange={(event) => setFromDay(event.target.value)}
            className="w-40"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-to" className="text-xs text-muted-foreground">
            {t("auditLog.to")}
          </Label>
          <Input
            id="audit-to"
            type="date"
            value={toDay}
            min={fromDay || undefined}
            onChange={(event) => setToDay(event.target.value)}
            className="w-40"
          />
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(await auditLogsReport(t, locale, query, shownFilters))
          }
        />
      </div>

      {error ? (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {getApiErrorMessage(error) ?? t("auditLog.loadError")}
        </p>
      ) : null}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("auditLog.empty")}
          </p>
        ) : (
          <Table data-testid="audit-log-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t("excelExport.col.time")}</TableHead>
                <TableHead>{t("auditLog.colActor")}</TableHead>
                <TableHead>{t("auditLog.colAction")}</TableHead>
                <TableHead>{t("auditLog.colTarget")}</TableHead>
                <TableHead>{t("auditLog.colDetails")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTime(entry.createdAt, locale)}
                  </TableCell>
                  <TableCell>
                    <span className="block text-sm font-medium">
                      {entry.actor.role === SYSTEM
                        ? t("auditLog.role.system")
                        : (entry.actor.name ?? entry.actor.email)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {entry.actor.role === SYSTEM
                        ? t("auditLog.systemHint")
                        : auditRoleText(t, entry.actor.role)}
                    </span>
                    {entry.ip && (
                      <span className="block font-mono text-xs text-muted-foreground">
                        {entry.ip}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="min-w-44 text-sm font-medium">
                    {auditActionText(t, entry.action)}
                  </TableCell>
                  <TableCell className="min-w-36 text-sm">
                    {auditTargetText(t, entry)}
                  </TableCell>
                  <TableCell className="min-w-56 max-w-96 text-xs text-muted-foreground">
                    {auditDetailLines(t, entry, locale).map((line) => (
                      <span key={line} className="block [overflow-wrap:anywhere]">
                        {line}
                      </span>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
