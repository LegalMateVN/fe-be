import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { ChatAttachmentService } from './chat-attachment.service';

// A SEPARATE controller, NO @UseGuards — ChatAttachmentController applies
// JwtAuthGuard at the class level, so a single route inside it can't be
// made public. The one route here secures itself with a token signed by
// ChatAttachmentService (see getViewUrl/getObjectKeyForToken), for the
// same reason as DocumentPublicController: <img src>/window.open() can't
// send an Authorization header.
@ApiTags('Chat Attachments')
@Controller('chats/attachments')
export class ChatAttachmentPublicController {
  constructor(private readonly chatAttachmentService: ChatAttachmentService) {}

  @Get('raw-file')
  async getRawFile(
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const objectKey = this.chatAttachmentService.getObjectKeyForToken(token);

    // DOCX is converted to PDF right in here (see
    // ChatAttachmentService.getDisplayContent) — returns a buffer instead
    // of a stream since the conversion needs to read all the original
    // bytes first, there's nothing to stream from the start.
    const { buffer, contentType } =
      await this.chatAttachmentService.getDisplayContent(objectKey);

    res.setHeader('Content-Type', contentType);
    res.send(buffer);
  }
}
