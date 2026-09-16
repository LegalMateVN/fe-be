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
  // token alone.
  @Get('raw-file/:fileName')
  async getRawFile(
    @Param('fileName') _fileName: string,
    @Query('token') token: string,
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
    // "attachment" (not "inline" like DocumentPublicController) — forces
    // the browser to download the file with the correct name instead of
    // trying to open/render it, since this is always the user's "export
    // file" action, not a preview. The Google Docs Viewer fetches this
    // server-side, so this header doesn't affect the "View on Google
    // Docs" path (the FE opens this URL nested inside Google's own viewer
    // link, it doesn't navigate the browser straight to here).
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(fileName)}"`,
    );
    stream.pipe(res);
  }
}
