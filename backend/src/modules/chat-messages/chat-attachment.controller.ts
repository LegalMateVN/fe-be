import {
  Controller,
  Get,
  HttpStatus,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { fixMulterFilenameEncoding } from 'src/common/multer-filename.util';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { throttleLimit } from 'src/guards/throttler.guard';
import { User } from '../user/entities/user.entity';
import { ChatAttachmentService } from './chat-attachment.service';

// 10 times/minute/user — comfortable enough for real usage (a few
// files/messages), while blocking automated spam. Tracked per user
// (JwtAuthGuard runs BEFORE ThrottlerGuard in the @UseGuards list, so
// req.user is already set by the time getTracker runs — see
// app.module.ts::ThrottlerModule.forRoot).
// Raised for the e2e suite the same way as the others (see throttleLimit).
const UPLOAD_RATE_LIMIT = {
  default: { limit: throttleLimit('UPLOAD_THROTTLE_LIMIT', 10), ttl: 60_000 },
};

// Doesn't require a session to exist — picking a file on the "new
// conversation" screen (no session created yet) can still upload+resolve,
// see chat-attachment.service.ts.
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
    // Do NOT catch the error and wrap it in a ResponseData here — doing so
    // would return the SUCCESSFUL HTTP status (201, POST's default) with
    // the error statusCode ONLY inside the JSON body, and the FE (axios)
    // doesn't read that field, so it would NEVER detect a mime/size
    // validation error (really tested: uploading a blocked .json file
    // still got HTTP 201). Let the BadRequestException from the service
    // propagate up to AllExceptionsFilter (registered globally in
    // main.ts) instead — that filter sets the real HTTP status itself +
    // wraps it in the correct ResponseData.
    // Multer/busboy mangles non-ASCII filenames (see
    // fixMulterFilenameEncoding) — corrected in place before it reaches
    // the service, which stores/returns it as the attachment's display
    // name.
    file.originalname = fixMulterFilenameEncoding(file.originalname);

    const data = await this.chatAttachmentService.uploadAttachment(
      user.id,
      file,
    );
    return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  // objectKey contains "/" (see uploadAttachment) so it's received via a
  // query param, not a path param. Used by the FE to re-display an image
  // in a chat bubble AFTER a reload (the local blob URL used at send time
  // doesn't survive a reload) — see ChatAttachmentService.getViewUrl.
  @Get('view-url')
  @ApiOperation({
    summary:
      'Lấy presigned URL tạm để xem lại 1 file/ảnh đính kèm đã gửi (chỉ file của chính user)',
  })
  async getViewUrl(
    @CurrentUser() user: any,
    @Query('objectKey') objectKey: string,
  ) {
    const url = await this.chatAttachmentService.getViewUrl(user.id, objectKey);
    return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
  }

  // The file itself rather than a link to it (DOCX converted to PDF, as
  // raw-file serves it): the mobile app downloads it through the API and
  // opens it on the phone, which a BACKEND_PUBLIC_URL link on localhost
  // cannot reach.
  @Get('content')
  @ApiOperation({
    summary:
      'Download an attachment already sent (own files only; DOCX as PDF)',
  })
  async getContent(
    @CurrentUser() user: User,
    @Query('objectKey') objectKey: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, contentType } =
      await this.chatAttachmentService.getOwnedDisplayContent(
        user.id,
        objectKey,
      );
    res.setHeader('Content-Type', contentType);
    res.send(buffer);
  }
}
