"use client";

import {
  AlertCircle,
  Loader2,
  LockKeyhole,
  LockKeyholeOpen,
  Search,
} from "lucide-react";
import { useState } from "react";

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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { SortableTableHead } from "@/components/ui/sortable-table-head";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as userService from "@/services/user.service";
import type { Locale } from "@/store/locale-store";
import type { User } from "@/types/user";

const SEARCH_DEBOUNCE_MS = 500;

type AccountAction = "lock" | "unlock";
type StatusFilter = "all" | "active" | "locked";
type RoleFilter = "all" | "user" | "lawyer";
type SortState = { direction: "asc" | "desc" } | null;

function formatDate(date: string | undefined, locale: Locale) {
  if (!date) {
    return "-";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN").format(
    parsedDate,
  );
}

export default function UsersManagementPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminUsers.title")} · LegalMateVN Admin`);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [nameSort, setNameSort] = useState<SortState>(null);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [accountAction, setAccountAction] = useState<AccountAction>("lock");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const normalizedSearch = debouncedSearch.trim();

  const {
    items: users,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error: fetchError,
    refetch,
  } = usePaginatedQuery<User>({
    queryFn: ({ page, limit }) =>
      userService.getUsers({
        page,
        limit,
        search: normalizedSearch || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        role: roleFilter === "all" ? undefined : roleFilter,
        nameSortOrder: nameSort
          ? nameSort.direction === "asc"
            ? "ASC"
            : "DESC"
          : undefined,
      }),
    deps: [normalizedSearch, statusFilter, roleFilter, nameSort],
  });

  const error =
    mutationError ??
    (fetchError ? getApiErrorMessage(fetchError) || t("adminUsers.fetchError") : null);

  const handleNameSortClick = () => {
    setNameSort((current) => {
      if (!current) return { direction: "asc" };
      if (current.direction === "asc") return { direction: "desc" };
      return null;
    });
  };

  const handleOpenStatusDialog = (user: User, action: AccountAction) => {
    setSelectedUser(user);
    setAccountAction(action);
  };

  const handleConfirmStatusChange = async () => {
    if (!selectedUser) {
      return;
    }

    setIsUpdatingStatus(true);

    try {
      await userService.updateUser(selectedUser.id, {
        isActive: accountAction === "unlock",
      });
      setSelectedUser(null);
      setMutationError(null);
      await refetch();
    } catch (err: unknown) {
      const fallbackMessage =
        accountAction === "lock"
          ? t("adminUsers.lockError")
          : t("adminUsers.unlockError");
      setMutationError(getApiErrorMessage(err) || fallbackMessage);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const isLockAction = accountAction === "lock";

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("adminUsers.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminUsers.subtitle")}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="relative max-w-sm flex-1 min-w-55"
        >
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adminUsers.searchPlaceholder")}
            className="pl-9"
          />
        </form>

        <FilterSelect
          label={t("adminUsers.statusFilterLabel")}
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          options={[
            { value: "all", label: t("common.all") },
            { value: "active", label: t("common.statusActive") },
            { value: "locked", label: t("common.statusLocked") },
          ]}
        />

        <FilterSelect
          label={t("adminUsers.roleFilterLabel")}
          value={roleFilter}
          onValueChange={(value) => setRoleFilter(value as RoleFilter)}
          options={[
            { value: "all", label: t("common.all") },
            { value: "user", label: t("common.user") },
            { value: "lawyer", label: t("profile.roleLawyer") },
          ]}
        />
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
              <SortableTableHead
                label={t("adminUsers.colName")}
                sorted={nameSort ? nameSort.direction : false}
                onClick={handleNameSortClick}
              />
              <TableHead>Email</TableHead>
              <TableHead>{t("common.phone")}</TableHead>
              <TableHead>{t("common.dob")}</TableHead>
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead className="text-right">
                {t("common.actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center">
                  <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
                  {t("adminUsers.loading")}
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-12 text-center text-muted-foreground"
                >
                  {normalizedSearch || statusFilter !== "all" || roleFilter !== "all"
                    ? t("adminUsers.noSearchResults")
                    : t("adminUsers.empty")}
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => {
                const isActive = user.isActive !== false;

                return (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-7">
                          {user.avatarUrl && (
                            <AvatarImage src={user.avatarUrl} alt={user.name || user.email} />
                          )}
                          <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                            {(user.name || user.email).charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span>{user.name || "-"}</span>
                        {user.role === "lawyer" && (
                          <Badge variant="outline" className="text-[11px]">
                            {t("profile.roleLawyer")}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone || "-"}</TableCell>
                    <TableCell>
                      {formatDate(user.dateOfBirth, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={isActive ? "outline" : "destructive"}
                        className={
                          isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : undefined
                        }
                      >
                        {isActive
                          ? t("common.statusActive")
                          : t("common.statusLocked")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className={
                          isActive
                            ? "border-destructive/25 bg-destructive/5 text-destructive shadow-sm hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                        }
                        onClick={() =>
                          handleOpenStatusDialog(
                            user,
                            isActive ? "lock" : "unlock",
                          )
                        }
                        title={
                          isActive
                            ? t("adminUsers.lockActionTitle")
                            : t("adminUsers.unlockActionTitle")
                        }
                        aria-label={
                          isActive
                            ? t("adminUsers.lockActionTitle")
                            : t("adminUsers.unlockActionTitle")
                        }
                      >
                        {isActive ? (
                          <LockKeyhole className="size-4" />
                        ) : (
                          <LockKeyholeOpen className="size-4" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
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

      <AlertDialog
        open={!!selectedUser}
        onOpenChange={(open) => !open && setSelectedUser(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isLockAction
                ? t("adminUsers.lockDialogTitle")
                : t("adminUsers.unlockDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminUsers.dialogAccountPrefix")}{" "}
              <strong>{selectedUser?.email}</strong>{" "}
              {isLockAction
                ? t("adminUsers.lockDialogDescSuffix")
                : t("adminUsers.unlockDialogDescSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmStatusChange}
              disabled={isUpdatingStatus}
              className={
                isLockAction
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }
            >
              {isUpdatingStatus && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {isLockAction
                ? t("adminUsers.lockConfirm")
                : t("adminUsers.unlockConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
