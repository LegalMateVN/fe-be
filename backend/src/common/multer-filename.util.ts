// Multer (via busboy) decodes the multipart "filename" header parameter
// as latin1 by default, regardless of what the browser actually sent —
// browsers put raw UTF-8 bytes there without percent-encoding, so any
// non-ASCII filename (Vietnamese, Chinese, emoji...) comes out of
// `file.originalname` as mojibake (e.g. "Văn bản.txt" -> "VÄƒn báº£n.txt").
// Re-interpreting those same bytes as UTF-8 recovers the original name —
// this is a well-known Multer/busboy limitation, not something wrong with
// how the FE sends the file.
export function fixMulterFilenameEncoding(originalName: string): string {
  return Buffer.from(originalName, 'latin1').toString('utf8');
}
