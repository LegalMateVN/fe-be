import type { ExcelReport } from "@/lib/excel-export";
import type { TranslationKey } from "@/lib/i18n/translations";

// What a page's report builder gets and gives (lib/excel-reports/*):
// the page's t, and the report without the words useExcelExport adds.
export type Translate = (key: TranslationKey) => string;
export type ReportDraft = Omit<ExcelReport, "labels" | "exportedBy">;

// "Name", or "Name (đã xoá)" for a deleted account — just "(đã xoá)" once
// it has been anonymised and has no name left.
export function personText(
  t: Translate,
  name: string,
  isDeleted: boolean,
): string {
  if (!isDeleted) return name;
  const deleted = `(${t("adminConsultations.deleted")})`;
  return name.trim() ? `${name} ${deleted}` : deleted;
}
