import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { renderPdf } from 'src/common/pdf/pdfmake';
import {
  formatVnd,
  invoiceDateLine,
  VIETNAM_TIME_ZONE,
  vndInWords,
} from '../invoice/invoice-format';
import { PayoutMethod, WithdrawalStatus } from './enums/withdrawal.enums';
import { countsTowardsBatch, maskAccountNumber } from './payout-batch.rules';

// The payout statement (bảng kê chi) the accountant prints and the admin
// signs by hand (accountant-voucher.md § A4.4): approval is on paper for
// now, so this is the record of what was, or is about to be, paid. One
// for a batch, or one for a single request.

export interface PayoutStatementRow {
  code: string;
  recipient: string;
  bankName: string;
  accountNumber: string;
  amount: number;
  transferNote: string;
  status: WithdrawalStatus;
}

export interface PayoutStatementData {
  // LMB… for a batch, LMW… for a single request.
  code: string;
  isBatch: boolean;
  method: PayoutMethod | null;
  // When the batch was made, or the request asked for.
  createdAt: Date;
  printedAt: Date;
  // Who made the batch, or who last handled the request; empty when nobody
  // has yet.
  preparedBy: string;
  rows: PayoutStatementRow[];
}

const ACCENT = '#1e3a8a';
const MUTED = '#475569';

const METHOD_LABEL: Record<PayoutMethod, string> = {
  [PayoutMethod.PAYOS]: 'Chi hộ qua PayOS',
  [PayoutMethod.MANUAL]: 'Chuyển khoản tay',
};

const LEFT_OUT = '#94a3b8';

// On a batch, a line back in the queue was not paid by this batch.
function statusLabel(row: PayoutStatementRow, isBatch: boolean): string {
  if (isBatch && row.status === WithdrawalStatus.PENDING) {
    return 'Không chi được';
  }
  return STATUS_LABEL[row.status];
}

// The rows the total adds up: on a batch, only those paid or on their way
// (countsTowardsBatch); a single request's statement is printed to be
// paid, so its one row always counts.
function countedRows(data: PayoutStatementData): PayoutStatementRow[] {
  return data.isBatch
    ? data.rows.filter((row) => countsTowardsBatch(row.status))
    : data.rows;
}

const STATUS_LABEL: Record<WithdrawalStatus, string> = {
  [WithdrawalStatus.PENDING]: 'Chờ chi',
  [WithdrawalStatus.PROCESSING]: 'Đang chi',
  [WithdrawalStatus.PAID]: 'Đã chi',
  [WithdrawalStatus.REJECTED]: 'Từ chối',
  [WithdrawalStatus.CANCELLED]: 'Đã huỷ',
};

export function renderPayoutStatementPdf(
  data: PayoutStatementData,
): Promise<Buffer> {
  return renderPdf(payoutStatementDocument(data));
}

export function payoutStatementFileName(code: string): string {
  return `bang-ke-chi-${code}.pdf`;
}

// Exported for the tests, which check what is on it without parsing a PDF.
export function payoutStatementDocument(
  data: PayoutStatementData,
): TDocumentDefinitions {
  const counted = countedRows(data);
  const total = counted.reduce((sum, row) => sum + row.amount, 0);
  const leftOut = data.rows.length - counted.length;
  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [36, 32, 36, 36],
    info: { title: `Bảng kê chi ${data.code}`, author: 'LegalMateVN' },
    defaultStyle: { font: 'Roboto', fontSize: 9, lineHeight: 1.2 },
    content: [
      header(data),
      details(data),
      rowsTable(data, total),
      ...(leftOut > 0
        ? [
            {
              text: `${leftOut} lệnh không chi được trong lô này (in màu nhạt) không tính vào tổng.`,
              italics: true,
              color: MUTED,
              margin: [0, 4, 0, 0] as [number, number, number, number],
            },
          ]
        : []),
      {
        text: [
          { text: 'Tổng số tiền bằng chữ: ', bold: true },
          { text: `${vndInWords(total)}.`, italics: true },
        ],
        margin: [0, 6, 0, 0],
      },
      signatures(data),
    ],
  };
}

function header(data: PayoutStatementData): Content {
  return {
    columns: [
      {
        width: '*',
        stack: [
          { text: 'LegalMateVN', bold: true, fontSize: 14, color: ACCENT },
          {
            text: 'Nền tảng tư vấn pháp lý',
            fontSize: 8,
            color: MUTED,
          },
        ],
      },
      {
        width: 'auto',
        alignment: 'right',
        stack: [
          { text: 'BẢNG KÊ CHI TIỀN RÚT VÍ', bold: true, fontSize: 15 },
          {
            text: invoiceDateLine(data.createdAt),
            italics: true,
            color: MUTED,
          },
        ],
      },
    ],
    margin: [0, 0, 0, 10],
  };
}

function details(data: PayoutStatementData): Content {
  const line = (label: string, value: string) => ({
    text: [
      { text: `${label}: `, color: MUTED },
      { text: value, bold: true },
    ],
  });
  return {
    stack: [
      line(data.isBatch ? 'Mã lô' : 'Mã lệnh', data.code),
      line(
        'Hình thức chi',
        data.method ? METHOD_LABEL[data.method] : 'Chưa chi',
      ),
      line('Số lệnh', lineCount(data)),
      line('In lúc', formatDateTime(data.printedAt)),
    ],
    margin: [0, 0, 0, 8],
  };
}

// "3", or "2 (1 lệnh không chi được)" on a batch where a line failed.
function lineCount(data: PayoutStatementData): string {
  const counted = countedRows(data).length;
  const leftOut = data.rows.length - counted;
  return leftOut > 0
    ? `${counted} (${leftOut} lệnh không chi được)`
    : String(counted);
}

function rowsTable(data: PayoutStatementData, total: number): Content {
  const { rows, isBatch } = data;
  const head = (text: string) => ({
    text,
    bold: true,
    alignment: 'center' as const,
    fillColor: '#eef2ff',
  });
  return {
    table: {
      headerRows: 1,
      widths: [24, 52, '*', 90, 78, 70, 100, 50],
      body: [
        [
          head('STT'),
          head('Mã lệnh'),
          head('Người nhận'),
          head('Ngân hàng'),
          head('Số tài khoản'),
          head('Số tiền (đ)'),
          head('Nội dung CK'),
          head('Trạng thái'),
        ],
        ...rows.map((row, index) => {
          const color =
            isBatch && !countsTowardsBatch(row.status) ? LEFT_OUT : undefined;
          const cell = (text: string, alignment?: 'center' | 'right') => ({
            text,
            ...(alignment ? { alignment } : {}),
            ...(color ? { color } : {}),
          });
          return [
            cell(String(index + 1), 'center'),
            cell(row.code),
            cell(row.recipient),
            cell(row.bankName),
            cell(maskAccountNumber(row.accountNumber)),
            cell(formatVnd(row.amount), 'right'),
            cell(row.transferNote),
            cell(statusLabel(row, isBatch)),
          ];
        }),
        [
          {
            text: 'Tổng cộng:',
            colSpan: 5,
            alignment: 'right' as const,
            bold: true,
          },
          // The cells the label spans.
          '',
          '',
          '',
          '',
          {
            text: formatVnd(total),
            alignment: 'right' as const,
            bold: true,
          },
          { text: '', colSpan: 2 },
          '',
        ],
      ],
    },
  };
}

// Approval is on paper (accountant-voucher.md, "Lệnh rút lớn"): the
// accountant prepares, the admin signs.
function signatures(data: PayoutStatementData): Content {
  const block = (title: string, name: string) => ({
    width: '*',
    alignment: 'center' as const,
    stack: [
      { text: title, bold: true },
      {
        text: '(Ký, ghi rõ họ tên)',
        italics: true,
        color: MUTED,
        fontSize: 8,
      },
      { text: name, margin: [0, 48, 0, 0] as [number, number, number, number] },
    ],
  });
  return {
    columns: [
      block('Người lập (Kế toán)', data.preparedBy),
      block('Người duyệt (Admin)', ''),
    ],
    margin: [0, 18, 0, 0],
  };
}

// "10/12/2026 14:05", in Vietnam time.
function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: VIETNAM_TIME_ZONE,
  }).format(date);
}
