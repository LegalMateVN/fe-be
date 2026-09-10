import {
  Controller,
  Get,
  HttpStatus,
  Post,
  Query,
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

// Không cần session tồn tại — chọn file lúc màn "cuộc trò chuyện mới" (chưa
// tạo session) vẫn upload+resolve được, xem chat-attachment.service.ts.
@ApiTags('Chat Attachments')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@ApiBearerAuth()
@Controller('chats/attachments')
export class ChatAttachmentController {
  constructor(private readonly chatAttachmentService: ChatAttachmentService) {}

  @Post()
  @ApiOperation({
    summary:
      'Upload + đọc/OCR sẵn 1 file/ảnh lên Minio NGAY LÚC đính kèm, dùng object key trả về khi gửi tin nhắn (POST .../messages)',
  })
  @Throttle(UPLOAD_RATE_LIMIT)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadAttachment(
    @CurrentUser() user: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // KHÔNG tự bắt lỗi rồi bọc lại ResponseData ở đây — làm vậy sẽ trả về
    // đúng HTTP status THÀNH CÔNG (201, mặc định của POST) kèm statusCode
    // lỗi CHỈ nằm trong JSON body, mà FE (axios) không đọc field đó nên
    // KHÔNG BAO GIỜ phát hiện được lỗi validate mime/size (đã test thật:
    // upload file .json bị chặn vẫn nhận HTTP 201). Để BadRequestException
    // từ service tự lan lên AllExceptionsFilter (đăng ký global ở main.ts)
    // — filter đó tự set đúng HTTP status thật + bọc đúng ResponseData.
    const data = await this.chatAttachmentService.uploadAttachment(
      user.id,
      file,
    );
    return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  // objectKey chứa "/" (xem uploadAttachment) nên nhận qua query, không phải
  // path param. Dùng để FE hiện lại ảnh trong bong bóng chat SAU KHI reload
  // (blob URL cục bộ lúc gửi không sống sót qua reload) — xem
  // ChatAttachmentService.getViewUrl.
  @Get('view-url')
  @ApiOperation({
    summary:
      'Lấy presigned URL tạm để xem lại 1 file/ảnh đính kèm đã gửi (chỉ file của chính user)',
  })
  async getViewUrl(
    @CurrentUser() user: any,
    @Query('objectKey') objectKey: string,
  ) {
    const url = await this.chatAttachmentService.getViewUrl(
      user.id,
      objectKey,
    );
    return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
  }
}
