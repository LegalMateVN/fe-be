import { byteRange } from './consultation-attachment-public.controller';

// Safari and the phones' players fetch a voice clip by byte range.
describe('byteRange', () => {
  it('answers the whole file without a usable header', () => {
    expect(byteRange(undefined, 100)).toBeNull();
    expect(byteRange('bytes=-', 100)).toBeNull();
    expect(byteRange('bytes=0-1,5-9', 100)).toBeNull();
  });

  it('reads an open, a closed and a suffix range', () => {
    expect(byteRange('bytes=0-', 100)).toEqual({ start: 0, end: 99 });
    expect(byteRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 });
    expect(byteRange('bytes=10-500', 100)).toEqual({ start: 10, end: 99 });
    expect(byteRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
  });

  it('refuses a range outside the file', () => {
    expect(byteRange('bytes=100-', 100)).toBe('unsatisfiable');
    expect(byteRange('bytes=5-2', 100)).toBe('unsatisfiable');
    expect(byteRange('bytes=-0', 100)).toBe('unsatisfiable');
  });
});
