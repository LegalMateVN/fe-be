import { detectMimeType } from './file-signature';

const fromHex = (hex: string) => Buffer.from(hex.replace(/\s/g, ''), 'hex');

describe('detectMimeType', () => {
  it.each([
    ['PDF', Buffer.from('%PDF-1.4\n%âãÏÓ\n'), 'application/pdf'],
    ['JPEG', fromHex('ff d8 ff e0 00 10 4a 46 49 46'), 'image/jpeg'],
    ['PNG', fromHex('89 50 4e 47 0d 0a 1a 0a 00 00 00 0d'), 'image/png'],
    [
      'WEBP',
      Buffer.concat([
        Buffer.from('RIFF'),
        fromHex('1a000000'),
        Buffer.from('WEBPVP8L'),
      ]),
      'image/webp',
    ],
  ])('recognizes %s', (_name, buffer, expected) => {
    expect(detectMimeType(buffer)).toBe(expected);
  });

  it.each([
    ['an empty file', Buffer.alloc(0)],
    [
      'HTML renamed to .png',
      Buffer.from('<html><script>alert(1)</script></html>'),
    ],
    ['a DOCX (zip) file', fromHex('50 4b 03 04 14 00 06 00')],
    ['a truncated PNG signature', fromHex('89 50 4e 47')],
    [
      'a RIFF file that is not WEBP (WAV)',
      Buffer.concat([
        Buffer.from('RIFF'),
        fromHex('24000000'),
        Buffer.from('WAVEfmt '),
      ]),
    ],
  ])('rejects %s', (_name, buffer) => {
    expect(detectMimeType(buffer)).toBeNull();
  });
});
