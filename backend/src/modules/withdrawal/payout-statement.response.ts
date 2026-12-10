import type { Response } from 'express';

// A payout statement PDF, inline (the browser shows it) unless asked to be
// saved. Never cached: it carries bank details.
export function sendPdf(
  res: Response,
  pdf: { buffer: Buffer; fileName: string },
  download: boolean,
): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${pdf.fileName}"`,
  );
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdf.buffer);
}
