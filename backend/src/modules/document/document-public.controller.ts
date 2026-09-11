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

// Controller RIÊNG, KHÔNG @UseGuards(JwtAuthGuard) — DocumentController áp
// guard này ở mức class nên không thể mở 1 route lẻ ra public trong đó. Route
// duy nhất ở đây (raw-file) tự bảo mật bằng token do DocumentService ký
// (xem getViewUrl/getDocumentForRawFileToken), không dùng JWT phiên đăng
// nhập — Google Docs Viewer và window.open() đều không gửi kèm header
// Authorization được nên bắt buộc phải xác thực qua query param thay vì
// header.
@ApiTags('documents')
@Controller('documents')
export class DocumentPublicController {
  constructor(private readonly documentService: DocumentService) {}

  @Get(':id/raw-file')
  async getRawFile(
    @Param('id', ParseIntPipe) id: number,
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
      `inline; filename="${encodeURIComponent(document.originalFileName)}"`,
    );
    stream.pipe(res);
  }
}
