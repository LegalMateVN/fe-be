import { DELETION_REASON_LABEL } from "@/lib/account-deletion";
import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { User } from "@/types/user";

import type { ReportDraft, Translate } from "./types";

export interface UsersShownFilters {
  status: "all" | "active" | "locked" | "deleted";
  role: "all" | "user" | "lawyer";
  search: string;
}

// /admin/users: the accounts the page lists, with sign-up and deletion
// details (who deleted, why, when it is purged, what the wallet held).
export async function usersReport(
  t: Translate,
  fetchPage: (params: PageQueryParams) => Promise<PaginatedResponse<User>>,
  shown: UsersShownFilters,
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  const filters: ExcelFilter[] = [
    ...(shown.status !== "all"
      ? [
          {
            label: t("adminUsers.statusFilterLabel"),
            value: statusText(t, shown.status),
          },
        ]
      : []),
    ...(shown.role !== "all"
      ? [
          {
            label: t("adminUsers.roleFilterLabel"),
            value: t(
              shown.role === "lawyer" ? "profile.roleLawyer" : "common.user",
            ),
          },
        ]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
  ];
  const status = (user: User) =>
    statusText(
      t,
      user.deletedAt
        ? "deleted"
        : user.isActive === false
          ? "locked"
          : "active",
    );

  return {
    title: t("adminUsers.title"),
    fileName: "nguoi-dung",
    filters,
    sheets: [
      excelSheet({
        name: t("adminUsers.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.code"),
            value: (u) => Number(u.id),
            kind: "number",
          },
          { header: t("adminUsers.colName"), value: (u) => u.name },
          { header: t("excelExport.col.email"), value: (u) => u.email },
          { header: t("common.phone"), value: (u) => u.phone },
          {
            header: t("common.dob"),
            value: (u) => u.dateOfBirth,
            kind: "date",
          },
          {
            header: t("adminUsers.roleFilterLabel"),
            value: (u) =>
              t(u.role === "lawyer" ? "profile.roleLawyer" : "common.user"),
          },
          { header: t("common.statusLabel"), value: status },
          {
            header: t("excelExport.col.signedUpAt"),
            value: (u) => u.created_At,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.termsAcceptedAt"),
            value: (u) => u.termsAcceptedAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.termsVersion"),
            value: (u) => u.termsVersion,
          },
          {
            header: t("excelExport.col.deletedAt"),
            value: (u) => u.deletedAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.deletedBy"),
            value: (u) =>
              u.deletedAt
                ? t(
                    u.deletedById === Number(u.id)
                      ? "adminUsers.deletedBySelf"
                      : "adminUsers.deletedByAdmin",
                  )
                : null,
          },
          {
            header: t("excelExport.col.deletionReason"),
            // As the page says it: "other" is the user's own words.
            value: (u) =>
              u.deletionReason === "other" && u.deletionNote
                ? u.deletionNote
                : u.deletionReason
                  ? t(DELETION_REASON_LABEL[u.deletionReason])
                  : null,
          },
          {
            header: t("excelExport.col.purgeAt"),
            value: (u) => u.purgeAt,
            kind: "date",
          },
          {
            header: t("excelExport.col.walletBalance"),
            value: (u) => u.walletBalance,
            kind: "money",
          },
        ],
      }),
    ],
  };
}

function statusText(
  t: Translate,
  status: "active" | "locked" | "deleted",
): string {
  return t(
    status === "deleted"
      ? "adminUsers.statusDeleted"
      : status === "locked"
        ? "common.statusLocked"
        : "common.statusActive",
  );
}
