"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  LockKeyhole,
  LockKeyholeOpen,
  Search,
} from "lucide-react";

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
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getApiErrorMessage } from "@/lib/api-error";
import { stripDiacritics } from "@/lib/utils";
import * as userService from "@/services/user.service";
import type { User } from "@/types/user";
import { useTranslation } from "@/hooks/use-translation";
import type { Locale } from "@/store/locale-store";

type AccountAction = "lock" | "unlock";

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
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [accountAction, setAccountAction] = useState<AccountAction>("lock");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Hệ thống chỉ dự định có 1 admin duy nhất, tab này chỉ để quản lý user thường.
  const regularUsers = users.filter((user) => user.role !== "admin");
  // Tìm kiếm tương đối: bỏ dấu cả 2 vế nên gõ "nguyen" vẫn khớp "Nguyễn".
  const normalizedSearch = stripDiacritics(search.trim().toLowerCase());
  const filteredUsers = normalizedSearch
    ? regularUsers.filter((user) =>
        [user.name, user.email, user.phone].some((value) =>
          value ? stripDiacritics(value.toLowerCase()).includes(normalizedSearch) : false,
        ),
      )
    : regularUsers;

  const fetchUsers = async () => {
    setIsLoading(true);

    try {
      const data = await userService.getUsers();
      setUsers(data);
      setError(null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminUsers.fetchError"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void fetchUsers();
    });
  }, []);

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
      await fetchUsers();
    } catch (err: unknown) {
      const fallbackMessage =
        accountAction === "lock"
          ? t("adminUsers.lockError")
          : t("adminUsers.unlockError");
      setError(getApiErrorMessage(err) || fallbackMessage);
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

      <form
        onSubmit={(e) => e.preventDefault()}
        className="relative mb-4 max-w-sm"
      >
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("adminUsers.searchPlaceholder")}
          className="pl-9"
        />
      </form>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("adminUsers.colName")}</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>{t("common.phone")}</TableHead>
              <TableHead>{t("common.dob")}</TableHead>
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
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
            ) : filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-12 text-center text-muted-foreground"
                >
                  {normalizedSearch
                    ? t("adminUsers.noSearchResults")
                    : t("adminUsers.empty")}
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => {
                const isActive = user.isActive !== false;

                return (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.name || "-"}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone || "-"}</TableCell>
                    <TableCell>{formatDate(user.dateOfBirth, locale)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={isActive ? "outline" : "destructive"}
                        className={
                          isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : undefined
                        }
                      >
                        {isActive ? t("common.statusActive") : t("common.statusLocked")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className={
                          isActive
                            ? "min-w-32 border-destructive/25 bg-destructive/5 text-destructive shadow-sm hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            : "min-w-32 border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                        }
                        onClick={() =>
                          handleOpenStatusDialog(
                            user,
                            isActive ? "lock" : "unlock",
                          )
                        }
                      >
                        {isActive ? (
                          <LockKeyhole className="mr-2 size-4" />
                        ) : (
                          <LockKeyholeOpen className="mr-2 size-4" />
                        )}
                        {isActive ? t("adminUsers.lockAction") : t("adminUsers.unlockAction")}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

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
              {isLockAction ? t("adminUsers.lockConfirm") : t("adminUsers.unlockConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
