import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ChatMessageExportService } from './chat-message-export.service';
import { ChatMessagesService } from './chat-messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { GetMessagesQueryDto } from './dto/get-messages-query.dto';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { formatSseEvent } from 'src/global/sse';

@ApiTags('Chat Messages')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('chats/sessions/:sessionId/messages')
export class ChatMessagesController {
  constructor(
    private readonly chatMessagesService: ChatMessagesService,
    private readonly chatMessageExportService: ChatMessageExportService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Get messages in a chat session, paginated newest-first (lazy loading)',
  })
  async getMessages(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: any,
    @Query() query: GetMessagesQueryDto,
  ) {
    try {
      const data = await this.chatMessagesService.getSessionMessages(
        +sessionId,
        user.id,
        query.cursor,
        query.limit,
      );
      return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post()
  @ApiOperation({ summary: 'Send a message to a chat session' })
  async addMessage(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateMessageDto,
  ) {
    try {
      const data = await this.chatMessagesService.addMessage(
        +sessionId,
        user.id,
        dto,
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

  @Get(':messageId/export-url')
  @ApiOperation({
    summary:
      'Get a short-lived public URL to download/view an AI answer as a .docx file',
  })
  async getExportUrl(
    @Param('sessionId') sessionId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: any,
  ) {
    try {
      const url = await this.chatMessageExportService.getExportUrl(
        user.id,
        +sessionId,
        messageId,
      );
      return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('stream')
  @ApiOperation({
    summary:
      'Send a message and stream the AI reply (and the session title, if this is the first message) as SSE',
  })
  async addMessageStream(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateMessageDto,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      await this.chatMessagesService.addMessageStream(
        +sessionId,
        user.id,
        dto,
        res,
      );
    } catch (error: any) {
      res.write(
        formatSseEvent({
          type: 'error',
          message: error.message || HttpMessage.INTERNAL_SERVER_ERROR,
        }),
      );
    } finally {
      res.end();
    }
  }
}
