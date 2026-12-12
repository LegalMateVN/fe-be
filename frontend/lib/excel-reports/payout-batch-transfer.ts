import type { TranslationKey } from "@/lib/i18n/translations";
import { bankLabel } from "@/lib/withdrawal";
import type { AdminWithdrawal, PayoutBatchDetail } from "@/types/withdrawal";

type Translate = (key: TranslationKey) => string;

// The transfer sheet of a batch paid by hand (accountant-voucher.md § A4.2):
// one row per line still to transfer, ready to copy into the bank's bulk
// transfer template. Unlike the admin reports (lib/excel-export.ts) it has
// no title block above the table: banks read the first row as the header.

// Bank apps and bulk-transfer files expect the recipient's name the way
// the bank holds it: capitals, without Vietnamese marks.
export function transferName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

// Exported for the tests: the rows the file holds, header first.
export function transferRows(t: Translate, items: AdminWithdrawal[]) {
  const header = [
    t("manualBatch.xlsNo"),
    t("manualBatch.xlsBank"),
    t("manualBatch.xlsAccount"),
    t("manualBatch.xlsName"),
    t("manualBatch.xlsAmount"),
    t("manualBatch.xlsNote"),
    t("manualBatch.xlsCode"),
  ].map((value) => ({
    value,
    fontWeight: "bold" as const,
    backgroundColor: "#FDECEC",
    borderStyle: "thin" as const,
  }));
  const body = items.map((item, index) => [
    { value: index + 1, type: Number },
    {
      value: bankLabel(item.bankSnapshot.bankCode, item.bankSnapshot.bankName),
    },
    // Text, so leading zeros and long numbers survive.
    { value: item.bankSnapshot.accountNumber, type: String },
    { value: transferName(item.bankSnapshot.accountHolderName) },
    { value: item.amount, type: Number, format: "#,##0" },
    { value: item.transferNote },
    { value: item.code },
  ]);
  return [header, ...body];
}

export async function downloadTransferSheet(
  t: Translate,
  batch: PayoutBatchDetail,
): Promise<void> {
  const items = batch.items.filter((item) => item.status === "processing");
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  await writeXlsxFile([
    {
      sheet: t("manualBatch.excelSheet"),
      data: transferRows(t, items),
      columns: [
        { width: 6 },
        { width: 22 },
        { width: 20 },
        { width: 30 },
        { width: 14 },
        { width: 24 },
        { width: 10 },
      ],
      stickyRowsCount: 1,
    },
  ]).toFile(`chuyen-khoan-${batch.code}.xlsx`);
}
