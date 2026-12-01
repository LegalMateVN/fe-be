import { Controller, Get, Headers, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ConsultationAttachmentService } from './consultation-attachment.service';

// No guard, for the same reason as LawyerDocumentPublicController: the FE
// opens this URL in <img>/a new tab, which cannot send an Authorization
// header. The signed 5-minute token — issued only when a participant of
// the thread read the message — is the access check.
@ApiTags('Consultation chat')
@Controller('conversations/attachments')
export class ConsultationAttachmentPublicController {
  constructor(private readonly attachments: ConsultationAttachmentService) {}

  @Get('raw-file')
  async getRawFile(
    @Query('token') token: string,
    @Res() res: Response,
    @Headers('range') range: string | undefined,
  ): Promise<void> {
    const { buffer, contentType, fileName } =
      await this.attachments.contentForToken(token);
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    // The stored type was verified from the file's content at upload; this
    // stops the browser from second-guessing it as something executable.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    // Safari and the phones' players fetch audio by byte range and refuse
    // to play a clip whose server cannot answer one.
    const slice = byteRange(range, buffer.length);
    if (slice === 'unsatisfiable') {
      res.status(416).setHeader('Content-Range', `bytes */${buffer.length}`);
      res.end();
      return;
    }
    if (slice) {
      res.status(206);
      res.setHeader(
        'Content-Range',
        `bytes ${slice.start}-${slice.end}/${buffer.length}`,
      );
      res.send(buffer.subarray(slice.start, slice.end + 1));
      return;
    }
    res.send(buffer);
  }
}

// One `bytes=start-end` range (the only form media players send), or null
// to answer with the whole file. Several ranges are answered whole too.
export function byteRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!match || (match[1] === '' && match[2] === '')) return null;
  let start: number;
  let end: number;
  if (match[1] === '') {
    // A suffix: the last N bytes.
    const suffix = Number(match[2]);
    if (suffix === 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}
