import { Controller, Get, Query, Res } from '@nestjs/common';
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
    res.send(buffer);
  }
}
