import { randomInt } from 'crypto';

// What an invoice says and how, kept free of Nest/TypeORM so it can be unit
// tested (invoice-format.spec.ts).

export const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

// Ký hiệu hóa đơn (Thông tư 78/2021/TT-BTC, Điều 4, khoản 1):
// - "1": hóa đơn giá trị gia tăng;
// - "K": không có mã của cơ quan thuế — only the tax authority hands out
//   that code, and the platform doesn't send its invoices there;
// - two digits: the year the invoice is issued, so numbers start again
//   from 1 every year;
// - "T": the seller registered to use e-invoices;
// - two letters the seller picks (INVOICE_SERIES_SUFFIX).
export function invoiceSeries(issuedAt: Date, suffix: string): string {
  const year = new Intl.DateTimeFormat('en', {
    year: '2-digit',
    timeZone: VIETNAM_TIME_ZONE,
  }).format(issuedAt);
  return `1K${year}T${suffix}`;
}

export const DEFAULT_SERIES_SUFFIX = 'LM';

export function isValidSeriesSuffix(suffix: string): boolean {
  return /^[A-Z]{2}$/.test(suffix);
}

// Số hóa đơn is printed with 8 digits, as e-invoices are.
export function formatInvoiceNumber(number: number): string {
  return String(number).padStart(8, '0');
}

// Consultation prices include VAT: the client pays the price shown and the
// invoice splits it. The tax is rounded to the đồng and the rest is the
// amount before tax, so the two always add up to what was paid.
export function splitVat(
  total: number,
  vatPercent: number,
): { amountBeforeTax: number; vatAmount: number } {
  const amountBeforeTax = Math.round((total * 100) / (100 + vatPercent));
  return { amountBeforeTax, vatAmount: total - amountBeforeTax };
}

// A total paid after a voucher's discount (accountant-voucher.md § B5):
// VAT is worked out on the price as discounted (Thông tư 219/2013, Điều 7),
// and the discount is printed before VAT, as a line of its own (chiết khấu
// thương mại), between the service at its full price and "Cộng tiền hàng".
// amountBeforeTax is after the discount; the service's line is
// amountBeforeTax + discountAmount, the pre-VAT part of the full price.
export function splitDiscountedVat(
  total: number,
  discount: number,
  vatPercent: number,
): { amountBeforeTax: number; vatAmount: number; discountAmount: number } {
  const { amountBeforeTax, vatAmount } = splitVat(total, vatPercent);
  if (discount <= 0) return { amountBeforeTax, vatAmount, discountAmount: 0 };
  const fullBeforeTax = splitVat(total + discount, vatPercent).amountBeforeTax;
  return {
    amountBeforeTax,
    vatAmount,
    discountAmount: fullBeforeTax - amountBeforeTax,
  };
}

// 1234567 → "1.234.567".
export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount);
}

// "Ngày 24 tháng 11 năm 2026", in Vietnam time.
export function invoiceDateLine(date: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: VIETNAM_TIME_ZONE,
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `Ngày ${part('day')} tháng ${part('month')} năm ${part('year')}`;
}

// "24/11/2026", in Vietnam time.
export function formatInvoiceDate(date: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: VIETNAM_TIME_ZONE,
  }).format(date);
}

// Letters and digits that can't be mistaken for one another when read off
// paper (no 0/O, 1/I).
const LOOKUP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LOOKUP_CODE_LENGTH = 10;

export function newLookupCode(): string {
  let code = '';
  for (let i = 0; i < LOOKUP_CODE_LENGTH; i++) {
    code += LOOKUP_ALPHABET[randomInt(LOOKUP_ALPHABET.length)];
  }
  return code;
}

export function normalizeLookupCode(code: string): string {
  return code.trim().toUpperCase();
}

const DIGITS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];
const GROUP_UNITS = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

// "Số tiền viết bằng chữ": 1250000 → "Một triệu hai trăm năm mươi nghìn
// đồng". Whole đồng from 0 up to the triệu tỷ.
export function vndInWords(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Not a whole VND amount: ${amount}`);
  }
  if (amount === 0) return 'Không đồng';

  const groups: number[] = [];
  for (let rest = amount; rest > 0; rest = Math.floor(rest / 1000)) {
    groups.push(rest % 1000);
  }
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue;
    // A group after a higher one is read in full: 1.005.000 is "một triệu
    // không trăm linh năm nghìn".
    const full = i < groups.length - 1;
    words.push(readGroup(groups[i], full));
    if (GROUP_UNITS[i]) words.push(GROUP_UNITS[i]);
  }
  const sentence = `${words.join(' ')} đồng`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

function readGroup(group: number, full: boolean): string {
  const hundreds = Math.floor(group / 100);
  const tens = Math.floor((group % 100) / 10);
  const units = group % 10;
  const words: string[] = [];

  if (full || hundreds > 0) words.push(DIGITS[hundreds], 'trăm');

  if (tens === 0) {
    if (units > 0 && words.length > 0) words.push('linh');
  } else if (tens === 1) {
    words.push('mười');
  } else {
    words.push(DIGITS[tens], 'mươi');
  }

  if (units === 1 && tens >= 2) words.push('mốt');
  else if (units === 5 && tens >= 1) words.push('lăm');
  else if (units > 0) words.push(DIGITS[units]);

  return words.join(' ');
}
