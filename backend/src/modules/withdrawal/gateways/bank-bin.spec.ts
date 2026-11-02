import { BANK_BINS, bankBin } from './bank-bin';

describe('bankBin', () => {
  it('answers with the six-digit BIN PayOS wants, not our short code', () => {
    expect(bankBin('VCB')).toBe('970436');
    expect(bankBin('vcb')).toBe('970436');
    expect(bankBin(' MB ')).toBe('970422');
  });

  // The two codes that differ from VietQR's own ('ICB', 'VBA'): they are
  // the reason the mapping is written out rather than assumed.
  it('maps the codes whose short name does not match VietQR', () => {
    expect(bankBin('CTG')).toBe('970415');
    expect(bankBin('VARB')).toBe('970405');
  });

  it('says no for a bank it does not know, so it is paid by hand', () => {
    expect(bankBin('NOPE')).toBeNull();
    expect(bankBin('')).toBeNull();
  });

  it('keeps every BIN six digits and unique', () => {
    const bins = Object.values(BANK_BINS);
    expect(bins.every((bin) => /^\d{6}$/.test(bin))).toBe(true);
    expect(new Set(bins).size).toBe(bins.length);
  });
});
