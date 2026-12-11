import { InvoiceStatus } from './enums/invoice.enums';
import { invoiceDocument, InvoicePdfData } from './invoice-pdf';

const data: InvoicePdfData = {
  series: '1K26TLM',
  number: 7,
  lookupCode: 'ABCDEFGH23',
  issuedAt: new Date('2026-11-24T03:00:00Z'),
  status: InvoiceStatus.ISSUED,
  sellerName: 'CÔNG TY TNHH LEGALMATE VIỆT NAM',
  sellerTaxCode: '0312345678',
  sellerAddress: '12 Nguyễn Văn Bảo, Phường Hạnh Thông, TP. Hồ Chí Minh',
  sellerPhone: null,
  sellerEmail: 'support@legalmate.vn',
  buyerName: 'Trần Thị Ngọc Ánh',
  buyerEmail: 'client01@example.com',
  itemName:
    'Dịch vụ tư vấn pháp lý: Tư vấn chia tài sản khi ly hôn — Luật sư Nguyễn Minh Tuấn (lịch hẹn ngày 24/11/2026)',
  amountBeforeTax: 454545,
  discountAmount: 0,
  discountLabel: null,
  vatPercent: 10,
  vatAmount: 45455,
  totalAmount: 500000,
  replaces: null,
  lookupUrl: 'http://localhost:3001/invoices/lookup?code=ABCDEFGH23',
};

// Every string the document would print, in order.
function texts(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) =>
      ['text', 'stack', 'columns', 'content', 'table', 'body'].includes(key)
        ? texts(value)
        : [],
    );
  }
  return [];
}

describe('invoiceDocument', () => {
  it('prints the invoice in full', () => {
    const printed = texts(invoiceDocument(data).content).join('|');
    for (const expected of [
      'HÓA ĐƠN GIÁ TRỊ GIA TĂNG',
      'Ngày 24 tháng 11 năm 2026',
      '1K26TLM',
      '00000007',
      'CÔNG TY TNHH LEGALMATE VIỆT NAM',
      '0312345678',
      'Trần Thị Ngọc Ánh',
      '454.545',
      '45.455',
      '500.000',
      'Năm trăm nghìn đồng.',
      'ABCDEFGH23',
    ]) {
      expect(printed).toContain(expected);
    }
    // No phone configured: no empty "Điện thoại:" line.
    expect(printed).not.toContain('Điện thoại');
    expect(invoiceDocument(data).watermark).toBeUndefined();
  });

  it('puts the LM logo above the seller brand', () => {
    const header = invoiceDocument(data).content as {
      columns: { stack: { image?: string }[] }[];
    }[];
    const [logo] = header[0].columns[0].stack;
    // A data URL: pdfmake is allowed to read nothing but its fonts.
    expect(logo.image).toMatch(/^data:image\/png;base64,iVBORw0KGgo/);
  });

  it('stamps a cancelled or replaced invoice', () => {
    expect(
      invoiceDocument({ ...data, status: InvoiceStatus.CANCELLED }).watermark,
    ).toMatchObject({ text: 'ĐÃ HỦY' });
    expect(
      invoiceDocument({ ...data, status: InvoiceStatus.REPLACED }).watermark,
    ).toMatchObject({ text: 'ĐÃ BỊ THAY THẾ' });
  });

  it('prints a voucher as a discount line before VAT', () => {
    // 500.000đ less a 50.000đ voucher: VAT on the 450.000đ paid.
    const printed = texts(
      invoiceDocument({
        ...data,
        amountBeforeTax: 409091,
        discountAmount: 45454,
        discountLabel: 'Voucher LEGAL50K',
        vatAmount: 40909,
        totalAmount: 450000,
      }).content,
    ).join('|');
    for (const expected of [
      '454.545',
      'Chiết khấu thương mại (Voucher LEGAL50K)',
      '-45.454',
      '409.091',
      '40.909',
      '450.000',
      'Bốn trăm năm mươi nghìn đồng.',
    ]) {
      expect(printed).toContain(expected);
    }
  });

  it('has no discount line without a voucher', () => {
    const printed = texts(invoiceDocument(data).content).join('|');
    expect(printed).not.toContain('Chiết khấu');
  });

  it('names the invoice a replacement replaces', () => {
    const printed = texts(
      invoiceDocument({
        ...data,
        replaces: {
          series: '1K26TLM',
          number: 3,
          issuedAt: new Date('2026-11-20T03:00:00Z'),
        },
      }).content,
    ).join('|');
    expect(printed).toContain(
      'Thay thế cho hóa đơn ký hiệu 1K26TLM, số 00000003, ngày 20/11/2026',
    );
  });
});
