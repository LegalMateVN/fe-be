// A markdown table's delimiter row: "|---|:---:|" (the leading and
// trailing pipes are optional, three dashes at least).
const TABLE_DELIMITER_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/m;

// Whether an AI answer has a table, i.e. whether its "Xuất sang tài liệu"
// menu offers the Excel file (one sheet per table, made by the backend).
export function hasMarkdownTable(content: string): boolean {
  return TABLE_DELIMITER_RE.test(content);
}
