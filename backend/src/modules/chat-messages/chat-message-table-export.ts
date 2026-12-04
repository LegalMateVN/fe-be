import { marked, type Tokens } from 'marked';
import type { Cell, Row, Sheet } from 'write-excel-file/node';

// The tables of an AI answer as an Excel workbook (ChatMessageExportService
// .buildExcelExport): one sheet per markdown table, in order, so a report
// the assistant drew ("lịch hẹn tháng này", "thu nhập theo phiên"...) can be
// sorted, summed and filtered like any spreadsheet. Same look as the admin
// pages' exports (frontend/lib/excel-export.ts): a short block saying what
// the file is, then the table with a bold, frozen header row.

export const XLSX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface AnswerTable {
  header: string[];
  rows: string[][];
}

// What the file says about itself above each table.
export interface TableExportInfo {
  title: string;
  exportedAtLabel: string;
  exportedAt: string;
  sheetName: (index: number) => string;
}

const CITATION_MARKER_RE = /\[\[(\d+)\]\]/g;
const MONEY_FORMAT = '#,##0 "đ"';
const MAX_COLUMN_WIDTH = 60;

export function extractTables(content: string): AnswerTable[] {
  return marked
    .lexer(content)
    .filter((token): token is Tokens.Table => token.type === 'table')
    .map((table) => ({
      header: table.header.map((cell) => plainText(cell.text)),
      rows: table.rows.map((row) => row.map((cell) => plainText(cell.text))),
    }));
}

// The cell as Excel should hold it: Vietnamese-written numbers ("1.500.000",
// "1.500.000 đ", "4,9", "12%") become real numbers, so they add up; anything
// else stays the text it was.
export function toCell(text: string): Cell {
  const money = /^(-?\d{1,3}(?:\.\d{3})+|-?\d+)\s*(?:đ|₫|vnđ|vnd)$/i.exec(text);
  if (money) {
    return { value: parseVietnameseNumber(money[1]), format: MONEY_FORMAT };
  }
  if (/^-?\d{1,3}(?:\.\d{3})+$/.test(text) || /^-?\d+$/.test(text)) {
    // A long digit string (an id, a phone, an account number) stays text,
    // or Excel shows it in scientific notation and drops leading zeros.
    if (/^-?0\d/.test(text) || text.replace(/\D/g, '').length > 15) {
      return text;
    }
    return { value: parseVietnameseNumber(text), format: '#,##0' };
  }
  if (/^-?\d+,\d+$/.test(text)) {
    return { value: Number(text.replace(',', '.')), format: '#,##0.##' };
  }
  const percent = /^(-?\d+(?:,\d+)?)\s*%$/.exec(text);
  if (percent) {
    return {
      value: Number(percent[1].replace(',', '.')) / 100,
      format: '0.##%',
    };
  }
  return text;
}

export function buildSheets(
  tables: AnswerTable[],
  info: TableExportInfo,
): Sheet<Buffer>[] {
  return tables.map((table, index) => {
    const width = Math.max(table.header.length, 1);
    const intro: Row[] = [
      [
        {
          value: info.title,
          fontWeight: 'bold',
          fontSize: 14,
          columnSpan: width,
        },
      ],
      [
        {
          value: `${info.exportedAtLabel}: ${info.exportedAt}`,
          columnSpan: width,
        },
      ],
      [],
    ];
    const header: Row = table.header.map((text) => ({
      value: text,
      fontWeight: 'bold',
      backgroundColor: '#FDECEC',
      borderStyle: 'thin',
    }));
    const rows: Row[] = table.rows.map((row) =>
      table.header.map((_, column) => toCell(row[column] ?? '')),
    );
    return {
      sheet: info.sheetName(index + 1),
      data: [...intro, header, ...rows],
      columns: table.header.map((text, column) => ({
        width: columnWidth([text, ...table.rows.map((row) => row[column])]),
      })),
      stickyRowsCount: intro.length + 1,
    };
  });
}

function columnWidth(texts: (string | undefined)[]): number {
  const longest = Math.max(...texts.map((text) => (text ?? '').length), 8);
  return Math.min(longest + 2, MAX_COLUMN_WIDTH);
}

function parseVietnameseNumber(text: string): number {
  return Number(text.replace(/\./g, ''));
}

// The cell's markdown as the words a reader sees: no "[[n]]" citation
// numbers (meaningless outside the app, as in the Word export), no bold or
// code marks, a link as its text.
function plainText(markdown: string): string {
  return markdown
    .replace(CITATION_MARKER_RE, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
