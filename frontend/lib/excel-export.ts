import { isAxiosError } from "axios";

import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";

// "Xuất Excel" on the admin lists: what the page shows, under its current
// filters, every page of it, as a report like the big admin systems give
// (Shopify, KiotViet, MISA): a short block saying what the file is — title,
// when and by whom it was exported, the filters, how many rows — then the
// table with a bold header that stays put while scrolling, money and
// counts as real numbers and times as real dates (Vietnam time), so the
// file can be summed, sorted and filtered. Built in the browser from the
// same list APIs and labels the page uses, so the file reads like the
// screen. The backend's chat export (chat-message-table-export.ts) looks
// the same.

export type ExcelValue = string | number | Date | null | undefined;

export interface ExcelColumn<T> {
  header: string;
  value: (row: T) => ExcelValue;
  // text by default; money is VND.
  kind?: "text" | "money" | "number" | "datetime" | "date";
  // In characters; worked out from the content when left out.
  width?: number;
  // Added up in the "total" row under the table (a SUM formula, so it
  // follows any edit made in Excel).
  sum?: boolean;
}

export interface ExcelSheet<T> {
  // The sheet's tab, and the table's title in the block above it.
  name: string;
  columns: ExcelColumn<T>[];
  rows: T[];
  // All the rows there were, when more than MAX_EXPORT_ROWS were left out.
  total?: number;
}

export interface ExcelFilter {
  label: string;
  value: string;
}

export interface ExcelReport {
  title: string;
  // Without extension; the date is added ("giao-dich_2026-12-03.xlsx").
  fileName: string;
  exportedBy?: string;
  filters: ExcelFilter[];
  // Typed per sheet by the caller (excelSheet), loose here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sheets: ExcelSheet<any>[];
  labels: ExcelReportLabels;
}

// The words of the block above the table, in the page's language.
export interface ExcelReportLabels {
  exportedAt: string;
  exportedBy: string;
  filters: string;
  noFilter: string;
  rows: string;
  total: string;
  // "{shown} of {total} rows: narrow the filters to get the rest".
  truncated: (shown: number, total: number) => string;
}

// Enough for any list of this platform, few enough requests (100 rows
// each) to stay under the API's rate limit of 100 a minute.
export const MAX_EXPORT_ROWS = 5000;
const PAGE_SIZE = 100;
const MONEY_FORMAT = '#,##0 "đ"';
const NUMBER_FORMAT = "#,##0";
const DATETIME_FORMAT = "dd/mm/yyyy hh:mm";
const DATE_FORMAT = "dd/mm/yyyy";
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const MAX_WIDTH = 60;
const MAX_CELL_CHARS = 32767;

// Keeps a sheet's rows and columns typed together.
export function excelSheet<T>(sheet: ExcelSheet<T>): ExcelSheet<T> {
  return sheet;
}

// Every page of a list under its current filters, one page after another,
// up to MAX_EXPORT_ROWS.
export async function fetchAllRows<T>(
  fetchPage: (params: PageQueryParams) => Promise<PaginatedResponse<T>>,
): Promise<{ rows: T[]; total: number }> {
  const rows: T[] = [];
  let total = 0;
  for (let page = 1; rows.length < MAX_EXPORT_ROWS; page++) {
    const result = await withRateLimitWait(() =>
      fetchPage({ page, limit: PAGE_SIZE }),
    );
    rows.push(...result.items);
    total = result.meta.total;
    if (page >= result.meta.totalPages || result.items.length === 0) break;
  }
  return { rows: rows.slice(0, MAX_EXPORT_ROWS), total };
}

// A long export can run into the API's rate limit (429): it waits as long
// as the API says (Retry-After, at most a minute) and asks again, once.
async function withRateLimitWait<R>(request: () => Promise<R>): Promise<R> {
  try {
    return await request();
  } catch (error) {
    if (!isAxiosError(error) || error.response?.status !== 429) throw error;
    const seconds = Number(error.response.headers["retry-after"]) || 60;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(seconds, 60) * 1000),
    );
    return request();
  }
}

export async function downloadExcelReport(report: ExcelReport): Promise<void> {
  // Loaded on the first export only: no weight on the pages until then.
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const now = new Date();
  await writeXlsxFile(
    report.sheets.map((sheet) => buildSheet(report, sheet, now)),
  ).toFile(`${report.fileName}_${isoDate(now)}.xlsx`);
}

// Exported for the tests: what one sheet holds.
export function buildSheet<T>(
  report: ExcelReport,
  sheet: ExcelSheet<T>,
  now: Date,
) {
  const span = Math.max(sheet.columns.length, 2);
  const { labels } = report;
  const line = (value: string, extra: object = {}) => [
    { value, columnSpan: span, ...extra },
  ];
  const filters = report.filters.length
    ? report.filters.map((f) => `${f.label}: ${f.value}`).join(" · ")
    : labels.noFilter;
  const rowCount =
    sheet.total !== undefined && sheet.total > sheet.rows.length
      ? labels.truncated(sheet.rows.length, sheet.total)
      : `${labels.rows}: ${sheet.rows.length}`;

  const intro = [
    line(report.title, { fontWeight: "bold", fontSize: 14 }),
    // A one-table report is named after its table already.
    ...(sheet.name === report.title
      ? []
      : [line(sheet.name, { fontWeight: "bold" })]),
    line(`${labels.exportedAt}: ${formatVietnamTime(now)}`),
    ...(report.exportedBy
      ? [line(`${labels.exportedBy}: ${report.exportedBy}`)]
      : []),
    line(`${labels.filters}: ${filters}`),
    line(rowCount, {
      textColor:
        sheet.total && sheet.total > sheet.rows.length ? "#B91C1C" : undefined,
    }),
    [],
  ];
  const header = sheet.columns.map((column) => ({
    value: column.header,
    fontWeight: "bold" as const,
    backgroundColor: "#FDECEC",
    borderStyle: "thin" as const,
    wrap: true,
  }));
  const body = sheet.rows.map((row) =>
    sheet.columns.map((column) => toCell(column, column.value(row))),
  );
  // Rows are 1-based in Excel; the table starts under the intro and header.
  const firstRow = intro.length + 2;
  const lastRow = firstRow + body.length - 1;
  const totals =
    body.length > 0 && sheet.columns.some((column) => column.sum)
      ? [
          sheet.columns.map((column, index) =>
            column.sum
              ? {
                  // No leading "=": the file stores the formula bare, and
                  // Excel calls the workbook damaged otherwise.
                  value: `SUM(${columnLetter(index)}${firstRow}:${columnLetter(index)}${lastRow})`,
                  type: "Formula" as const,
                  format:
                    column.kind === "money" ? MONEY_FORMAT : NUMBER_FORMAT,
                  fontWeight: "bold" as const,
                  topBorderStyle: "thin" as const,
                }
              : index === 0
                ? { value: labels.total, fontWeight: "bold" as const }
                : null,
          ),
        ]
      : [];

  return {
    sheet: safeSheetName(sheet.name),
    data: [...intro, header, ...body, ...totals],
    columns: sheet.columns.map((column) => ({
      width: column.width ?? autoWidth(column, sheet.rows),
    })),
    stickyRowsCount: intro.length + 1,
  };
}

function toCell<T>(column: ExcelColumn<T>, value: ExcelValue) {
  if (value === null || value === undefined || value === "") return null;
  switch (column.kind) {
    case "money":
      return { value: Number(value), type: Number, format: MONEY_FORMAT };
    case "number":
      return { value: Number(value), type: Number, format: NUMBER_FORMAT };
    case "datetime":
    case "date": {
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      return {
        value: inVietnamTime(date),
        type: Date,
        format: column.kind === "date" ? DATE_FORMAT : DATETIME_FORMAT,
      };
    }
    default: {
      const text = String(value);
      // Excel's limit for one cell; past it the file will not open.
      return text.length > MAX_CELL_CHARS
        ? `${text.slice(0, MAX_CELL_CHARS - 1)}…`
        : text;
    }
  }
}

function autoWidth<T>(column: ExcelColumn<T>, rows: T[]): number {
  if (column.kind === "datetime") return 17;
  if (column.kind === "date") return 12;
  const longest = rows
    .slice(0, 200)
    .reduce(
      (max, row) => Math.max(max, String(column.value(row) ?? "").length),
      column.header.length,
    );
  return Math.min(
    Math.max(longest + 2, column.kind === "money" ? 14 : 10),
    MAX_WIDTH,
  );
}

// Excel dates carry no time zone: it shows the stored clock time as is.
// Stored as Vietnam's clock time (UTC+7, no daylight saving), the file
// reads the same on any computer.
function inVietnamTime(date: Date): Date {
  return new Date(date.getTime() + VIETNAM_OFFSET_MS);
}

// "03/12/2026 15:20", Vietnam's clock, date first like the cells.
function formatVietnamTime(date: Date): string {
  const [day, time] = inVietnamTime(date).toISOString().split("T");
  const [year, month, dayOfMonth] = day.split("-");
  return `${dayOfMonth}/${month}/${year} ${time.slice(0, 5)}`;
}

function isoDate(date: Date): string {
  return inVietnamTime(date).toISOString().slice(0, 10);
}

// 0 → A, 25 → Z, 26 → AA.
function columnLetter(index: number): string {
  let letters = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

// Excel refuses a sheet name over 31 characters or with : \ / ? * [ ].
// A longer one is cut at the last whole word that fits.
function safeSheetName(name: string): string {
  const clean = name.replace(/[:\\/?*[\]]/g, " ").trim();
  if (clean.length <= 31) return clean || "Sheet1";
  const cut = clean.slice(0, 32);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut.slice(0, 31)).trim();
}
