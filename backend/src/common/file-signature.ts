// The MIME type multer reports comes from the client and can be anything —
// a renamed HTML file arrives as "image/png". Upload paths that only accept
// a few formats check the file's leading bytes (its signature) instead.

const startsWith = (buffer: Buffer, bytes: number[], offset = 0) =>
  buffer.length >= offset + bytes.length &&
  bytes.every((byte, index) => buffer[offset + index] === byte);

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

const SIGNATURES: { mimeType: string; matches: (buffer: Buffer) => boolean }[] =
  [
    {
      mimeType: 'application/pdf',
      matches: (b) => startsWith(b, ascii('%PDF-')),
    },
    {
      mimeType: 'image/jpeg',
      matches: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
    },
    {
      mimeType: 'image/png',
      matches: (b) =>
        startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
    {
      mimeType: 'image/webp',
      matches: (b) =>
        startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8),
    },
  ];

// The MIME type the content actually is, among PDF/JPEG/PNG/WEBP, or null
// when it's none of them (including an empty buffer).
export function detectMimeType(buffer: Buffer): string | null {
  return (
    SIGNATURES.find((signature) => signature.matches(buffer))?.mimeType ?? null
  );
}
