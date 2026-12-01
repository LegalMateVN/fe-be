import { readFileSync } from 'fs';
import * as path from 'path';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { InvoiceStatus } from './enums/invoice.enums';
import {
  formatInvoiceDate,
  formatInvoiceNumber,
  formatVnd,
  invoiceDateLine,
  vndInWords,
} from './invoice-format';

// Lays an invoice out the way Vietnamese VAT e-invoices look (title, ký hiệu
// and số top right, seller then buyer, the goods table, totals, the amount
// in words, signatures) and renders it with pdfmake. Roboto, shipped with
// pdfmake, has every Vietnamese letter; pdfmake draws the QR code itself.

type Pdfmake = typeof import('pdfmake');
let pdfmakeInstance: Pdfmake | null = null;

// Loaded on first use: pdfmake pulls in fontkit, an ES module Node's
// require() takes but Jest can't, so the specs only test invoiceDocument.
// pdfmake reads the font files from disk; nothing else may be read, and
// nothing fetched from the network.
function loadPdfmake(): Pdfmake {
  if (pdfmakeInstance) return pdfmakeInstance;
  // module.exports is a class instance: `import * as` would drop its methods.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfmake = require('pdfmake') as Pdfmake;
  const fontDir = path.join(
    path.dirname(require.resolve('pdfmake/package.json')),
    'fonts',
    'Roboto',
  );
  pdfmake.setFonts({
    Roboto: {
      normal: path.join(fontDir, 'Roboto-Regular.ttf'),
      bold: path.join(fontDir, 'Roboto-Medium.ttf'),
      italics: path.join(fontDir, 'Roboto-Italic.ttf'),
      bolditalics: path.join(fontDir, 'Roboto-MediumItalic.ttf'),
    },
  });
  pdfmake.setLocalAccessPolicy((file) =>
    path.resolve(file).startsWith(fontDir),
  );
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmakeInstance = pdfmake;
  return pdfmake;
}

export interface InvoicePdfData {
  series: string;
  number: number;
  lookupCode: string;
  issuedAt: Date;
  status: InvoiceStatus;
  sellerName: string;
  sellerTaxCode: string | null;
  sellerAddress: string | null;
  sellerPhone: string | null;
  sellerEmail: string | null;
  buyerName: string;
  buyerEmail: string;
  itemName: string;
  amountBeforeTax: number;
  vatPercent: number;
  vatAmount: number;
  totalAmount: number;
  // What a replacement invoice replaces.
  replaces: { series: string; number: number; issuedAt: Date } | null;
  // Where the QR code and the footer send the reader to look it up.
  lookupUrl: string;
}

const ACCENT = '#1e3a8a';
const MUTED = '#475569';

// The LM logo, drawn with the app's and the web's from one source by
// mobile/tool/brand_assets.py (nest-cli.json copies it into dist). Handed to
// pdfmake as a data URL: it may read only its fonts from disk.
let logo: string | null = null;
function logoDataUrl(): string {
  logo ??= `data:image/png;base64,${readFileSync(
    path.join(__dirname, 'assets', 'logo-mark.png'),
  ).toString('base64')}`;
  return logo;
}

export function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return loadPdfmake().createPdf(invoiceDocument(data)).getBuffer();
}

// Exported for the tests, which check what is on it without parsing a PDF.
export function invoiceDocument(data: InvoicePdfData): TDocumentDefinitions {
  const stamp =
    data.status === InvoiceStatus.CANCELLED
      ? 'ĐÃ HỦY'
      : data.status === InvoiceStatus.REPLACED
        ? 'ĐÃ BỊ THAY THẾ'
        : null;

  return {
    pageSize: 'A4',
    pageMargins: [40, 36, 40, 40],
    info: {
      title: `Hóa đơn ${data.series} số ${formatInvoiceNumber(data.number)}`,
      author: data.sellerName,
    },
    defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.25 },
    ...(stamp
      ? {
          watermark: {
            text: stamp,
            color: '#dc2626',
            opacity: 0.18,
            bold: true,
          },
        }
      : {}),
    content: [
      header(data),
      divider(),
      seller(data),
      divider(),
      buyer(data),
      itemsTable(data),
      {
        text: [
          { text: 'Số tiền viết bằng chữ: ', bold: true },
          { text: `${vndInWords(data.totalAmount)}.`, italics: true },
        ],
        margin: [0, 6, 0, 0],
      },
      signatures(),
      lookupFooter(data),
    ],
  };
}

function header(data: InvoicePdfData): Content {
  return {
    columns: [
      {
        width: 120,
        stack: [
          { image: logoDataUrl(), fit: [46, 35], margin: [0, 0, 0, 3] },
          { text: 'LegalMateVN', bold: true, fontSize: 15, color: ACCENT },
          {
            text: 'Nền tảng tư vấn pháp lý',
            fontSize: 8,
            color: MUTED,
          },
        ],
      },
      {
        width: '*',
        alignment: 'center',
        stack: [
          {
            text: 'HÓA ĐƠN GIÁ TRỊ GIA TĂNG',
            bold: true,
            fontSize: 15,
            color: ACCENT,
          },
          { text: '(VAT INVOICE)', italics: true, color: MUTED },
          {
            text: invoiceDateLine(data.issuedAt),
            italics: true,
            margin: [0, 4, 0, 0],
          },
          ...(data.replaces
            ? [
                {
                  text: `(Thay thế cho hóa đơn ký hiệu ${data.replaces.series}, số ${formatInvoiceNumber(data.replaces.number)}, ngày ${formatInvoiceDate(data.replaces.issuedAt)})`,
                  italics: true,
                  fontSize: 8.5,
                  margin: [0, 2, 0, 0] as [number, number, number, number],
                },
              ]
            : []),
        ],
      },
      {
        width: 120,
        alignment: 'right',
        stack: [
          { text: [{ text: 'Ký hiệu: ', color: MUTED }, data.series] },
          {
            text: [
              { text: 'Số: ', color: MUTED },
              {
                text: formatInvoiceNumber(data.number),
                bold: true,
                color: '#dc2626',
                fontSize: 11,
              },
            ],
          },
        ],
      },
    ],
  };
}

function seller(data: InvoicePdfData): Content {
  return {
    stack: [
      field('Đơn vị bán hàng', data.sellerName, true),
      field('Mã số thuế', data.sellerTaxCode),
      field('Địa chỉ', data.sellerAddress),
      field('Điện thoại', data.sellerPhone),
      field('Email', data.sellerEmail),
    ].filter((line): line is Content => line !== null),
  };
}

function buyer(data: InvoicePdfData): Content {
  return {
    stack: [
      field('Họ tên người mua hàng', data.buyerName, true),
      field('Email', data.buyerEmail),
      field('Hình thức thanh toán', 'Ví LegalMateVN'),
      field('Đồng tiền thanh toán', 'VND'),
    ].filter((line): line is Content => line !== null),
    margin: [0, 0, 0, 8],
  };
}

function field(
  label: string,
  value: string | null,
  bold = false,
): Content | null {
  if (!value) return null;
  return {
    text: [
      { text: `${label}: `, color: MUTED },
      { text: value, bold },
    ],
  };
}

function itemsTable(data: InvoicePdfData): Content {
  const head = (text: string) => ({
    text,
    bold: true,
    alignment: 'center' as const,
    fillColor: '#eef2ff',
  });
  const money = (amount: number, bold = false) => ({
    text: formatVnd(amount),
    alignment: 'right' as const,
    bold,
  });
  const totalRow = (label: string, amount: number, bold = false) => [
    { text: label, colSpan: 5, alignment: 'right' as const, bold },
    // The cells the label spans.
    '',
    '',
    '',
    '',
    money(amount, bold),
  ];

  return {
    table: {
      headerRows: 1,
      widths: [26, '*', 40, 34, 72, 80],
      body: [
        [
          head('STT'),
          head('Tên hàng hóa, dịch vụ'),
          head('ĐVT'),
          head('SL'),
          head('Đơn giá'),
          head('Thành tiền'),
        ],
        [
          { text: '1', alignment: 'center' },
          data.itemName,
          { text: 'Lượt', alignment: 'center' },
          { text: '1', alignment: 'center' },
          money(data.amountBeforeTax),
          money(data.amountBeforeTax),
        ],
        totalRow('Cộng tiền hàng:', data.amountBeforeTax),
        totalRow(
          `Thuế suất GTGT: ${formatPercent(data.vatPercent)}  —  Tiền thuế GTGT:`,
          data.vatAmount,
        ),
        totalRow('Tổng cộng tiền thanh toán:', data.totalAmount, true),
      ],
    },
    layout: {
      hLineColor: () => '#94a3b8',
      vLineColor: () => '#94a3b8',
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
  };
}

function signatures(): Content {
  const block = (title: string) => ({
    width: '*',
    alignment: 'center' as const,
    stack: [
      { text: title, bold: true },
      {
        text: '(Ký, ghi rõ họ tên)',
        italics: true,
        color: MUTED,
        fontSize: 8.5,
      },
    ],
  });
  return {
    columns: [block('Người mua hàng'), block('Người bán hàng')],
    margin: [0, 18, 0, 0],
  };
}

function lookupFooter(data: InvoicePdfData): Content {
  return {
    columns: [
      { qr: data.lookupUrl, fit: 72, width: 'auto' },
      {
        width: '*',
        margin: [10, 6, 0, 0],
        stack: [
          {
            text: [
              { text: 'Mã tra cứu: ', color: MUTED },
              { text: data.lookupCode, bold: true },
            ],
          },
          {
            text: [
              { text: 'Tra cứu hóa đơn tại: ', color: MUTED },
              { text: data.lookupUrl, link: data.lookupUrl, color: ACCENT },
            ],
          },
          {
            text: 'Hóa đơn điện tử, được khởi tạo từ hệ thống LegalMateVN.',
            italics: true,
            color: MUTED,
            fontSize: 8.5,
          },
        ],
      },
    ],
    margin: [0, 56, 0, 0],
  };
}

function divider(): Content {
  return {
    canvas: [
      {
        type: 'line',
        x1: 0,
        y1: 0,
        x2: 515,
        y2: 0,
        lineWidth: 0.6,
        lineColor: '#cbd5e1',
      },
    ],
    margin: [0, 8, 0, 8],
  };
}

function formatPercent(percent: number): string {
  return `${String(percent).replace('.', ',')}%`;
}
