import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { MinioService } from '../minio/minio.service';
import { ChatMessageExportService } from './chat-message-export.service';

// A SEPARATE controller, NO @UseGuards — same reason as
// ChatAttachmentPublicController/DocumentPublicController: this route is
// opened directly via window.open()/a Google Docs Viewer fetch, which
// can't send an Authorization header, so it secures itself with a token
// signed by ChatMessageExportService (see getExportUrl/getExportForToken).
//
// Kept separate from ChatAttachmentPublicController despite sharing the
// same token mechanism — that route DELIBERATELY doesn't set
// Content-Disposition (it serves viewing images/PDF/converted-DOCX inline
// in the app), whereas this one always needs to force a download with the
// real file name (see below) — 2 different contracts that shouldn't be
// merged into one route.
@ApiTags('Chat Message Export')
@Controller('chats/messages/export')
export class ChatMessageExportPublicController {
  constructor(
    private readonly chatMessageExportService: ChatMessageExportService,
    private readonly minioService: MinioService,
  ) {}

  // ':fileName' is never read — it only exists so the URL ends in a real
  // ".docx" extension for Google Docs Viewer's benefit (see
  // ChatMessageExportService.getExportUrl). All security is still the
  // token alone. 'disposition' is likewise unverified/cosmetic (see
  // below) — it only changes how the response is SERVED, not what's
  // readable, so it doesn't need to be part of the signed token.
  @Get('raw-file/:fileName')
  async getRawFile(
    @Param('fileName') _fileName: string,
    @Query('token') token: string,
    @Query('disposition') disposition: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { objectKey, fileName } =
      this.chatMessageExportService.getExportForToken(token);

    const [stream, contentType] = await Promise.all([
      this.minioService.getObjectStream(objectKey),
      this.minioService.getObjectContentType(objectKey),
    ]);

    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    // Previously ALWAYS "attachment", on the assumption that Google Docs
    // Viewer fetching this server-side wouldn't care about the header —
    // wrong: Google's fetcher DOES treat "attachment" as "this resource
    // isn't meant to be rendered", and intermittently (not every time,
    // which is what made this so confusing to pin down) falls back to
    // just handing the browser a raw download instead of the preview —
    // exactly the "File wasn't available on site" / stray "viewer"
    // download reported in practice. chat-interface.tsx now passes
    // ?disposition=inline when embedding this URL inside
    // docs.google.com/viewer (the "view" button), and leaves it unset for
    // the real download button (window.open() directly, still needs
    // "attachment" to force-download with the right name instead of the
    // browser trying to render raw DOCX bytes). The name goes in RFC 5987
    // form (filename*=UTF-8''...): Safari showed a percent-encoded
    // filename="..." as is ("Chia%20%C4%91%E1%BA%A5t.docx"), where Chrome
    // decoded it.
    res.setHeader(
      'Content-Disposition',
      `${disposition === 'inline' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    stream.pipe(res);
  }
}
