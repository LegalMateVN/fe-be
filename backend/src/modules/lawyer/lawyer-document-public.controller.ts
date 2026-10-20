import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { LawyerDocumentService } from './lawyer-document.service';

// No guard, for the same reason as ChatAttachmentPublicController: the FE
// opens this URL in <img>/<iframe>/a new tab, which can't send an
// Authorization header. The signed 5-minute token (issued only to the
// owning lawyer or an admin) is the access check.
@ApiTags('Lawyer — My Profile')
@Controller('lawyers/documents')
export class LawyerDocumentPublicController {
  constructor(private readonly lawyerDocumentService: LawyerDocumentService) {}

  @Get('raw-file')
  async getRawFile(
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, contentType, fileName } =
      await this.lawyerDocumentService.getContentForToken(token);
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
