import {
  Controller,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { ChatAttachmentService } from './chat-attachment.service';

// 10 lần/phút/user — đủ thoải mái cho dùng thật (vài file/tin nhắn), chặn
// được spam tự động. Track theo user (JwtAuthGuard chạy TRƯỚC ThrottlerGuard
// trong danh sách @UseGuards, nên req.user đã có sẵn khi getTracker chạy —
// xem app.module.ts::ThrottlerModule.forRoot).
const UPLOAD_RATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Chat Attachments')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@ApiBearerAuth()
@Controller('chats/sessions/:sessionId/attachments')
export class ChatAttachmentController {
  constructor(private readonly chatAttachmentService: ChatAttachmentService) {}

  @Post()
  @ApiOperation({
    summary:
      'Upload 1 file/ảnh lên Minio, dùng object key trả về để đính kèm khi gửi tin nhắn (POST .../messages)',
  })
  @Throttle(UPLOAD_RATE_LIMIT)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadAttachment(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    try {
      const data = await this.chatAttachmentService.uploadAttachment(
        +sessionId,
        user.id,
        file,
      );
      return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
