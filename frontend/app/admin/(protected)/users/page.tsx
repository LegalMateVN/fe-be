"use client";

import {
  AlertCircle,
  CheckCircle,
  Loader2,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { SortableTableHead } from "@/components/ui/sortable-table-head";
import { WalletAdjustDialog } from "@/components/wallet/wallet-adjust-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDeletionGraceDays } from "@/hooks/use-deletion-grace-days";
import {
  DELETION_BLOCKER_LABEL,
  DELETION_REASON_LABEL,
  getDeletionBlockers,
  type DeletionBlocker,
} from "@/lib/account-deletion";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { usersReport } from "@/lib/excel-reports/users";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import * as userService from "@/services/user.service";
import type { ForcedDeletion } from "@/services/user.service";
import * as walletService from "@/services/wallet.service";
import type { Locale } from "@/store/locale-store";
import type { User } from "@/types/user";
import type { WalletSummary } from "@/types/wallet";

const SEARCH_DEBOUNCE_MS = 500;

type AccountAction = "lock" | "unlock" | "delete" | "restore";
type StatusFilter = "all" | "active" | "locked" | "deleted";
type RoleFilter = "all" | "user" | "lawyer";
type SortState = { direction: "asc" | "desc" } | null;

const ACTION_TEXT: Record<
  AccountAction,
  { title: TranslationKey; confirm: TranslationKey; error: TranslationKey }
> = {
  lock: {
    title: "adminUsers.lockDialogTitle",
    confirm: "adminUsers.lockConfirm",
    error: "adminUsers.lockError",
  },
  unlock: {
    title: "adminUsers.unlockDialogTitle",
    confirm: "adminUsers.unlockConfirm",
    error: "adminUsers.unlockError",
  },
  delete: {
    title: "adminUsers.deleteDialogTitle",
    confirm: "adminUsers.deleteConfirm",
    error: "adminUsers.deleteError",
  },
  restore: {
    title: "adminUsers.restoreDialogTitle",
    confirm: "adminUsers.restoreConfirm",
    error: "adminUsers.restoreError",
  },
};

const DESTRUCTIVE_ACTIONS: AccountAction[] = ["lock", "delete"];

function runAccountAction(user: User, action: AccountAction): Promise<unknown> {
  switch (action) {
    case "lock":
    case "unlock":
      return userService.updateUser(user.id, { isActive: action === "unlock" });
    case "delete":
      return userService.deleteUser(user.id);
    case "restore":
      return userService.restoreUser(user.id);
  }
}

// "other" shows the user's own words instead of the generic label.
function getDeletionReasonText(
  user: User,
  t: (key: TranslationKey) => string,
): string | null {
  if (!user.deletionReason) return null;
  if (user.deletionReason === "other" && user.deletionNote) {
    return user.deletionNote;
  }
  return t(DELETION_REASON_LABEL[user.deletionReason]);
}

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
  const graceDays = useDeletionGraceDays();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [nameSort, setNameSort] = useState<SortState>(null);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [walletUser, setWalletUser] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // A delete the guard refused, with the reasons it gave (§7).
  const [blocked, setBlocked] = useState<{
    user: User;
    blockers: DeletionBlocker[];
  } | null>(null);
  const [accountAction, setAccountAction] = useState<AccountAction>("lock");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const normalizedSearch = debouncedSearch.trim();
  const exportExcel = useExcelExport();

  const fetchUsers = ({ page, limit }: { page: number; limit: number }) =>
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
    });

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
    queryFn: fetchUsers,
    deps: [normalizedSearch, statusFilter, roleFilter, nameSort],
  });

  const error =
    mutationError ??
    (fetchError
      ? getApiErrorMessage(fetchError) || t("adminUsers.fetchError")
      : null);

  const handleNameSortClick = () => {
    setNameSort((current) => {
      if (!current) return { direction: "asc" };
      if (current.direction === "asc") return { direction: "desc" };
      return null;
    });
  };

  const handleOpenStatusDialog = (user: User, action: AccountAction) => {
    setNotice(null);
    setSelectedUser(user);
    setAccountAction(action);
  };

  const handleOpenWalletDialog = (user: User) => {
    setNotice(null);
    setWalletUser(user);
  };

  const handleConfirmStatusChange = async () => {
    if (!selectedUser) {
      return;
    }

    setIsUpdatingStatus(true);

    try {
      await runAccountAction(selectedUser, accountAction);
      setSelectedUser(null);
      setMutationError(null);
      await refetch();
    } catch (err: unknown) {
      // Money or unfinished work in the way (§7): say which, and offer the
      // forced delete when it is only money.
      const blockers = getDeletionBlockers(err);
      if (accountAction === "delete" && blockers) {
        setBlocked({ user: selectedUser, blockers });
      } else {
        setMutationError(
          getApiErrorMessage(err) || t(ACTION_TEXT[accountAction].error),
        );
      }
      setSelectedUser(null);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const isDestructiveAction = DESTRUCTIVE_ACTIONS.includes(accountAction);

  const handleForceDeleted = async (user: User, result: ForcedDeletion) => {
    setBlocked(null);
    setNotice(
      interpolate(
        t(
          result.cancelledConsultations > 0
            ? "adminUsers.forceDeleteDoneWithConsultations"
            : "adminUsers.forceDeleteDone",
        ),
        {
          email: user.email,
          amount: formatVnd(result.refundedAmount, locale),
          count: String(result.cancelledConsultations),
        },
      ),
    );
    await refetch();
  };

  const renderDialogDescription = () => {
    const email = <strong>{selectedUser?.email}</strong>;
    switch (accountAction) {
      case "lock":
      case "unlock":
        return (
          <>
            {t("adminUsers.dialogAccountPrefix")} {email}{" "}
            {accountAction === "lock"
              ? t("adminUsers.lockDialogDescSuffix")
              : t("adminUsers.unlockDialogDescSuffix")}
          </>
        );
      case "delete":
        return interpolate(t("adminUsers.deleteDialogDesc"), {
          email: selectedUser?.email,
          days: graceDays ?? "…",
        });
      case "restore":
        return interpolate(t("adminUsers.restoreDialogDesc"), {
          email: selectedUser?.email,
        });
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminUsers.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminUsers.subtitle")}
          </p>
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await usersReport(t, fetchUsers, {
                status: statusFilter,
                role: roleFilter,
                search: normalizedSearch,
              }),
            )
          }
        />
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
            { value: "deleted", label: t("adminUsers.statusDeleted") },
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
      {notice && (
        <div
          className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
          data-testid="users-notice"
        >
          <CheckCircle className="size-5 shrink-0" /> {notice}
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
                  {normalizedSearch ||
                  statusFilter !== "all" ||
                  roleFilter !== "all"
                    ? t("adminUsers.noSearchResults")
                    : t("adminUsers.empty")}
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => {
                const isActive = user.isActive !== false;
                const isDeleted = Boolean(user.deletedAt);
                const deletionReason = isDeleted
                  ? getDeletionReasonText(user, t)
                  : null;

                return (
                  <TableRow
                    key={user.id}
                    data-testid={`user-row-${user.email}`}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-7">
                          {user.avatarUrl && (
                            <AvatarImage
                              src={user.avatarUrl}
                              alt={user.name || user.email}
                            />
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
                    {/* Capped so a long email can't push the actions column out of view. */}
                    <TableCell className="max-w-60 truncate" title={user.email}>
                      {user.email}
                    </TableCell>
                    <TableCell>{user.phone || "-"}</TableCell>
                    <TableCell>
                      {formatDate(user.dateOfBirth, locale)}
                    </TableCell>
                    <TableCell>
                      {isDeleted ? (
                        <div className="space-y-1 whitespace-nowrap">
                          <Badge variant="destructive">
                            {t("adminUsers.statusDeleted")}
                          </Badge>
                          <p className="text-xs text-muted-foreground">
                            {user.deletedById === user.id
                              ? t("adminUsers.deletedBySelf")
                              : t("adminUsers.deletedByAdmin")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {interpolate(t("adminUsers.purgeOn"), {
                              date: formatDate(
                                user.purgeAt ?? undefined,
                                locale,
                              ),
                            })}
                          </p>
                          {deletionReason && (
                            <p
                              className="max-w-44 truncate text-xs text-muted-foreground"
                              title={deletionReason}
                            >
                              {interpolate(t("adminUsers.deletionReason"), {
                                reason: deletionReason,
                              })}
                            </p>
                          )}
                          {user.walletRefunded ? (
                            <Badge
                              variant="outline"
                              className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                            >
                              {t("adminUsers.walletRefunded")}
                            </Badge>
                          ) : user.walletBalance ? (
                            <p className="text-xs text-destructive">
                              {interpolate(t("adminUsers.walletLeft"), {
                                amount: formatVnd(user.walletBalance, locale),
                              })}
                            </p>
                          ) : null}
                        </div>
                      ) : (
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
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isDeleted ? (
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                          onClick={() =>
                            handleOpenStatusDialog(user, "restore")
                          }
                          title={t("adminUsers.restoreActionTitle")}
                          aria-label={t("adminUsers.restoreActionTitle")}
                        >
                          <RotateCcw className="size-4" />
                        </Button>
                      ) : (
                        <div className="flex justify-end gap-2">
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
                          <Button
                            variant="outline"
                            size="icon-sm"
                            className="shadow-sm"
                            onClick={() => handleOpenWalletDialog(user)}
                            title={t("adminWallet.actionTitle")}
                            aria-label={t("adminWallet.actionTitle")}
                          >
                            <Wallet className="size-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            className="border-destructive/25 bg-destructive/5 text-destructive shadow-sm hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            onClick={() =>
                              handleOpenStatusDialog(user, "delete")
                            }
                            title={t("adminUsers.deleteActionTitle")}
                            aria-label={t("adminUsers.deleteActionTitle")}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      )}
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
              {t(ACTION_TEXT[accountAction].title)}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {renderDialogDescription()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmStatusChange}
              disabled={isUpdatingStatus}
              className={
                isDestructiveAction
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }
            >
              {isUpdatingStatus && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {t(ACTION_TEXT[accountAction].confirm)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ForceDeleteDialog
        key={blocked ? `force-${blocked.user.id}` : "force-closed"}
        blocked={blocked}
        onClose={() => setBlocked(null)}
        onDeleted={handleForceDeleted}
      />

      <WalletAdjustDialog
        key={walletUser?.id ?? "closed"}
        user={walletUser}
        onClose={() => setWalletUser(null)}
        onAdjusted={(user, summary) =>
          setNotice(
            interpolate(t("adminWallet.success"), {
              email: user.email,
              balance: formatVnd(summary.balance, locale),
            }),
          )
        }
      />
    </div>
  );
}

// A delete the guard refused (§7). It says what is in the way, then offers
// to delete anyway: unfinished consultations are cancelled and refunded,
// and whatever is left in the wallet is written out — the admin hands that
// money over by other means and records how, which goes on the ledger row.
// Only a consultation under dispute is refused, by the backend, when the
// admin confirms.
function ForceDeleteDialog({
  blocked,
  onClose,
  onDeleted,
}: {
  blocked: { user: User; blockers: DeletionBlocker[] } | null;
  onClose: () => void;
  onDeleted: (user: User, result: ForcedDeletion) => void | Promise<void>;
}) {
  const { t, locale } = useTranslation();
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [note, setNote] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Read when the dialog opens rather than taken from the row: an
  // adjustment made moments ago has to be part of what is written out.
  useEffect(() => {
    if (!blocked) return;
    let ignore = false;
    walletService
      .getUserWallet(blocked.user.id)
      .then((wallet) => !ignore && setSummary(wallet))
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [blocked]);

  const cancelsConsultations =
    blocked?.blockers.includes("activeConsultation") ?? false;
  const held = summary ? summary.balance + summary.pendingBalance : null;

  const handleConfirm = async () => {
    if (!blocked || !note.trim()) return;
    setError(null);
    setIsDeleting(true);
    try {
      const result = await userService.forceDeleteUser(
        blocked.user.id,
        note.trim(),
      );
      await onDeleted(blocked.user, result);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminUsers.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={blocked !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("adminUsers.blockedDialogTitle")}</DialogTitle>
          <DialogDescription>
            {blocked?.user.email}
            {held === null ? "" : ` · ${formatVnd(held, locale)}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <ul className="list-inside list-disc space-y-1 text-sm">
            {blocked?.blockers.map((blocker) => (
              <li key={blocker}>{t(DELETION_BLOCKER_LABEL[blocker])}</li>
            ))}
          </ul>

          {cancelsConsultations && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              {t("adminUsers.forceDeleteCancelsConsultations")}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="force-delete-note">
              {t("adminUsers.forceDeleteNoteLabel")}
            </Label>
            <Textarea
              id="force-delete-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {t("adminUsers.forceDeleteHint")}
            </p>
          </div>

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
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!note.trim() || isDeleting}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {isDeleting && <Loader2 className="size-4 animate-spin" />}
            {t("adminUsers.forceDeleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
