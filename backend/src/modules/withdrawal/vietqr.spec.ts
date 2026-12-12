import { crc16, vietQrPayload, vietQrSvg } from './vietqr';

// Reads an EMVCo payload back into its top-level fields.
function fields(payload: string): Record<string, string> {
  const out: Record<string, string> = {};
  let at = 0;
  while (at < payload.length) {
    const id = payload.slice(at, at + 2);
    const length = Number(payload.slice(at + 2, at + 4));
    out[id] = payload.slice(at + 4, at + 4 + length);
    at += 4 + length;
  }
  return out;
}

describe('vietqr', () => {
  it('computes CRC-16/CCITT-FALSE', () => {
    // The standard check value of this CRC.
    expect(crc16('123456789')).toBe('29B1');
  });

  it('builds a NAPAS transfer to an account, with amount and note', () => {
    const payload = vietQrPayload({
      bankBin: '970436',
      accountNumber: ' 1012345678 ',
      amount: 300000,
      note: 'LMW12 LEGALMATEVN',
    });
    const top = fields(payload);
    expect(top['00']).toBe('01');
    expect(top['01']).toBe('12');
    expect(top['53']).toBe('704');
    expect(top['54']).toBe('300000');
    expect(top['58']).toBe('VN');
    expect(fields(top['62'])['08']).toBe('LMW12 LEGALMATEVN');

    const merchant = fields(top['38']);
    expect(merchant['00']).toBe('A000000727');
    expect(merchant['02']).toBe('QRIBFTTA');
    expect(fields(merchant['01'])).toEqual({
      '00': '970436',
      '01': '1012345678',
    });

    // Ends with a CRC of everything before it, header included.
    expect(payload.slice(-8, -4)).toBe('6304');
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });

  it('refuses what a bank app could not read', () => {
    const ok = {
      bankBin: '970436',
      accountNumber: '1',
      amount: 1000,
      note: 'X',
    };
    expect(() => vietQrPayload({ ...ok, bankBin: 'VCB' })).toThrow(RangeError);
    expect(() => vietQrPayload({ ...ok, amount: 0 })).toThrow(RangeError);
    expect(() => vietQrPayload({ ...ok, amount: 10.5 })).toThrow(RangeError);
    expect(() => vietQrPayload({ ...ok, note: 'x'.repeat(120) })).toThrow(
      RangeError,
    );
  });

  it('draws the code as an SVG', async () => {
    const svg = await vietQrSvg('000201');
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
