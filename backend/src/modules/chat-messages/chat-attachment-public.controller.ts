import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { MinioService } from '../minio/minio.service';
import { ChatAttachmentService } from './chat-attachment.service';

// Controller RIÊNG, KHÔNG @UseGuards — ChatAttachmentController áp
// JwtAuthGuard ở mức class nên không mở public được 1 route lẻ trong đó.
// Route duy nhất ở đây tự bảo mật bằng token do ChatAttachmentService ký
// (xem getViewUrl/getObjectKeyForToken), cùng lý do với
// DocumentPublicController: <img src>/window.open() không gửi kèm header
// Authorization được.
@ApiTags('Chat Attachments')
@Controller('chats/attachments')
export class ChatAttachmentPublicController {
  constructor(
    private readonly chatAttachmentService: ChatAttachmentService,
    private readonly minioService: MinioService,
  ) {}

  @Get('raw-file')
  async getRawFile(
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const objectKey = this.chatAttachmentService.getObjectKeyForToken(token);

    const [stream, contentType] = await Promise.all([
      this.minioService.getObjectStream(objectKey),
      this.minioService.getObjectContentType(objectKey),
    ]);

    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    stream.pipe(res);
  }
}
