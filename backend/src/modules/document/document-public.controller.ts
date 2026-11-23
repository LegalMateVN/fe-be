import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { DocumentService } from './document.service';

// A SEPARATE controller, NO @UseGuards(JwtAuthGuard) — DocumentController
// applies this guard at the class level, so a single route inside it
// can't be made public. The one route here (raw-file) secures itself with
// a token signed by DocumentService (see
// getViewUrl/getDocumentForRawFileToken), not the login session's JWT —
// neither the Google Docs Viewer nor window.open() can send an
// Authorization header, so it must authenticate via a query param instead
// of a header.
@ApiTags('documents')
@Controller('documents')
export class DocumentPublicController {
  constructor(private readonly documentService: DocumentService) {}

  // ':fileName' is never read — it only exists so the URL ends in the
  // document's real extension for Google Docs Viewer's benefit (see
  // DocumentService.getViewUrl). All security is still the token alone,
  // verified against :id.
  @Get(':id/raw-file/:fileName')
  async getRawFile(
    @Param('id', ParseIntPipe) id: number,
    @Param('fileName') _fileName: string,
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const { document, responseContentType } =
      await this.documentService.getDocumentForRawFileToken(id, token);

    const stream = await this.documentService.getContentStream(
      document.objectKey,
    );

    res.setHeader('Content-Type', responseContentType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(document.originalFileName)}`,
    );
    stream.pipe(res);
  }
}
