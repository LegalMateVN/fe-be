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

// A voice clip from the chat's recorder (phase2-data-model.md §3.2): what
// browsers' MediaRecorder writes (WebM/Opus in Chrome and Firefox, MP4/AAC
// in Safari and newer Chrome, Ogg/Opus in older Firefox) and what the
// phones' recorders write (M4A/AAC, sometimes WAV). Kept apart from
// detectMimeType on purpose: no other upload path takes audio, and an MP4
// container could carry video, so only the voice route asks for this.
const AUDIO_SIGNATURES: {
  mimeType: string;
  matches: (buffer: Buffer) => boolean;
}[] = [
  {
    // EBML header, with a "webm" DocType somewhere in the first bytes —
    // plain Matroska is not something our recorders write.
    mimeType: 'audio/webm',
    matches: (b) =>
      startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) &&
      b.subarray(0, 64).includes(Buffer.from('webm', 'ascii')),
  },
  { mimeType: 'audio/ogg', matches: (b) => startsWith(b, ascii('OggS')) },
  // ISO base media: a box size, then "ftyp".
  { mimeType: 'audio/mp4', matches: (b) => startsWith(b, ascii('ftyp'), 4) },
  {
    mimeType: 'audio/wav',
    matches: (b) =>
      startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WAVE'), 8),
  },
  {
    mimeType: 'audio/mpeg',
    matches: (b) =>
      startsWith(b, ascii('ID3')) ||
      (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  },
];

// The audio type the content actually is, or null.
export function detectAudioMimeType(buffer: Buffer): string | null {
  return (
    AUDIO_SIGNATURES.find((signature) => signature.matches(buffer))?.mimeType ??
    null
  );
}
