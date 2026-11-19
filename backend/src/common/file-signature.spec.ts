import { detectAudioMimeType, detectMimeType } from './file-signature';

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

describe('detectAudioMimeType', () => {
  it.each([
    [
      'WebM from MediaRecorder',
      Buffer.concat([
        fromHex('1a 45 df a3 9f 42 86 81 01 42 f7 81 01 42 82 84'),
        Buffer.from('webm'),
      ]),
      'audio/webm',
    ],
    ['Ogg/Opus', Buffer.from('OggS\0\x02'), 'audio/ogg'],
    [
      'M4A from a phone',
      Buffer.concat([fromHex('00 00 00 20'), Buffer.from('ftypM4A ')]),
      'audio/mp4',
    ],
    [
      'WAV',
      Buffer.concat([
        Buffer.from('RIFF'),
        fromHex('24000000'),
        Buffer.from('WAVEfmt '),
      ]),
      'audio/wav',
    ],
    ['MP3 with an ID3 tag', Buffer.from('ID3\x04\0'), 'audio/mpeg'],
  ])('recognises %s', (_name, buffer, mimeType) => {
    expect(detectAudioMimeType(buffer)).toBe(mimeType);
  });

  it.each([
    ['an empty file', Buffer.alloc(0)],
    ['a PNG', fromHex('89 50 4e 47 0d 0a 1a 0a 00 00 00 0d')],
    ['a PDF', Buffer.from('%PDF-1.4')],
    ['plain Matroska (not WebM)', fromHex('1a 45 df a3 9f 42 86 81 01')],
  ])('rejects %s', (_name, buffer) => {
    expect(detectAudioMimeType(buffer)).toBeNull();
  });

  // The document check stays as it was: no other upload takes audio.
  it('is not accepted by detectMimeType', () => {
    expect(detectMimeType(Buffer.from('OggS\0\x02'))).toBeNull();
  });
});
