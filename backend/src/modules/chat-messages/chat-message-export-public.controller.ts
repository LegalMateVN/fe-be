import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { MinioService } from '../minio/minio.service';
import { ChatMessageExportService } from './chat-message-export.service';

// Controller RIÊNG, KHÔNG @UseGuards — cùng lý do với
// ChatAttachmentPublicController/DocumentPublicController: route này được
// mở trực tiếp bằng window.open()/Google Docs Viewer fetch, không gửi kèm
// header Authorization được, nên tự bảo mật bằng token do
// ChatMessageExportService ký (xem getExportUrl/getExportForToken).
//
// Tách riêng khỏi ChatAttachmentPublicController dù cùng cơ chế token —
// route đó CỐ Ý không set Content-Disposition (phục vụ xem ảnh/PDF/DOCX-đã-
// convert inline trong app), còn ở đây luôn cần ép tải về kèm tên file thật
// (xem bên dưới), 2 hợp đồng khác nhau không nên gộp chung 1 route.
@ApiTags('Chat Message Export')
@Controller('chats/messages/export')
export class ChatMessageExportPublicController {
  constructor(
    private readonly chatMessageExportService: ChatMessageExportService,
    private readonly minioService: MinioService,
  ) {}

  @Get('raw-file')
  async getRawFile(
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
    // "attachment" (không phải "inline" như DocumentPublicController) — ép
    // trình duyệt tải file về máy kèm đúng tên thay vì thử mở/render, vì đây
    // luôn là hành động "xuất file" của người dùng, không phải xem trước.
    // Google Docs Viewer fetch phía server nên header này không ảnh hưởng gì
    // tới đường "Xem trên Google Docs" (FE mở URL này lồng trong link viewer
    // của Google, không điều hướng thẳng trình duyệt tới đây).
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(fileName)}"`,
    );
    stream.pipe(res);
  }
}
