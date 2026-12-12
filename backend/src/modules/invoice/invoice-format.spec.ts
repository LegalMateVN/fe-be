import {
  formatInvoiceNumber,
  invoiceDateLine,
  invoiceSeries,
  LOOKUP_CODE_LENGTH,
  newLookupCode,
  splitDiscountedVat,
  splitVat,
  vndInWords,
} from './invoice-format';

describe('invoiceSeries', () => {
  it('carries the year in Vietnam time', () => {
    expect(invoiceSeries(new Date('2026-06-01T00:00:00Z'), 'LM')).toBe(
      '1K26TLM',
    );
    // 31/12/2026 18:00 UTC is already 2027 in Vietnam.
    expect(invoiceSeries(new Date('2026-12-31T18:00:00Z'), 'LM')).toBe(
      '1K27TLM',
    );
  });
});

describe('formatInvoiceNumber', () => {
  it('pads to 8 digits', () => {
    expect(formatInvoiceNumber(1)).toBe('00000001');
    expect(formatInvoiceNumber(12345678)).toBe('12345678');
  });
});

describe('splitVat', () => {
  it('splits a VAT-inclusive price that adds back up', () => {
    expect(splitVat(500000, 10)).toEqual({
      amountBeforeTax: 454545,
      vatAmount: 45455,
    });
    expect(splitVat(110000, 10)).toEqual({
      amountBeforeTax: 100000,
      vatAmount: 10000,
    });
    for (const total of [1, 99999, 123457, 2500000]) {
      const { amountBeforeTax, vatAmount } = splitVat(total, 8);
      expect(amountBeforeTax + vatAmount).toBe(total);
    }
  });

  it('has no tax at 0%', () => {
    expect(splitVat(300000, 0)).toEqual({
      amountBeforeTax: 300000,
      vatAmount: 0,
    });
  });
});

describe('splitDiscountedVat', () => {
  it('works VAT out on the price as discounted', () => {
    // 500.000đ with a 50.000đ voucher: the client paid 450.000đ.
    expect(splitDiscountedVat(450000, 50000, 10)).toEqual({
      amountBeforeTax: 409091,
      vatAmount: 40909,
      discountAmount: 45454,
    });
  });

  it('puts the full pre-VAT price back together', () => {
    for (const [total, discount] of [
      [450000, 50000],
      [123457, 4321],
      [99999, 1],
    ]) {
      const split = splitDiscountedVat(total, discount, 8);
      expect(split.amountBeforeTax + split.vatAmount).toBe(total);
      expect(split.amountBeforeTax + split.discountAmount).toBe(
        splitVat(total + discount, 8).amountBeforeTax,
      );
    }
  });

  it('is splitVat without a voucher', () => {
    expect(splitDiscountedVat(500000, 0, 10)).toEqual({
      ...splitVat(500000, 10),
      discountAmount: 0,
    });
  });
});

describe('invoiceDateLine', () => {
  it('is the date in Vietnam time', () => {
    expect(invoiceDateLine(new Date('2026-11-23T17:30:00Z'))).toBe(
      'Ngày 24 tháng 11 năm 2026',
    );
  });
});

describe('newLookupCode', () => {
  it('has no look-alike characters', () => {
    for (let i = 0; i < 50; i++) {
      const code = newLookupCode();
      expect(code).toHaveLength(LOOKUP_CODE_LENGTH);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/);
    }
  });
});

describe('vndInWords', () => {
  it.each([
    [0, 'Không đồng'],
    [5, 'Năm đồng'],
    [10, 'Mười đồng'],
    [15, 'Mười lăm đồng'],
    [21, 'Hai mươi mốt đồng'],
    [105, 'Một trăm linh năm đồng'],
    [110, 'Một trăm mười đồng'],
    [1000, 'Một nghìn đồng'],
    [45455, 'Bốn mươi lăm nghìn bốn trăm năm mươi lăm đồng'],
    [454545, 'Bốn trăm năm mươi bốn nghìn năm trăm bốn mươi lăm đồng'],
    [500000, 'Năm trăm nghìn đồng'],
    [1005000, 'Một triệu không trăm linh năm nghìn đồng'],
    [1250000, 'Một triệu hai trăm năm mươi nghìn đồng'],
    [2000001, 'Hai triệu không trăm linh một đồng'],
    [1000000000, 'Một tỷ đồng'],
    [1000000000000, 'Một nghìn tỷ đồng'],
  ])('%d → %s', (amount, words) => {
    expect(vndInWords(amount)).toBe(words);
  });

  it('refuses what is not a whole amount', () => {
    expect(() => vndInWords(-1)).toThrow(RangeError);
    expect(() => vndInWords(1.5)).toThrow(RangeError);
  });
});
