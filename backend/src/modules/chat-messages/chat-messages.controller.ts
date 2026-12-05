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
import {
  ChatMessageExportService,
  DOCX_MIME_TYPE,
} from './chat-message-export.service';
import { XLSX_MIME_TYPE } from './chat-message-table-export';
import { ChatMessagesService } from './chat-messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { GetMessagesQueryDto } from './dto/get-messages-query.dto';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { formatSseEvent } from 'src/global/sse';
import { User } from '../user/entities/user.entity';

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
    @CurrentUser() user: User,
    @Query() query: GetMessagesQueryDto,
  ) {
    const data = await this.chatMessagesService.getSessionMessages(
      +sessionId,
      user.id,
      query.cursor,
      query.limit,
    );
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }

  @Post()
  @ApiOperation({ summary: 'Send a message to a chat session' })
  async addMessage(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: User,
    @Body() dto: CreateMessageDto,
  ) {
    const data = await this.chatMessagesService.addMessage(
      +sessionId,
      user.id,
      dto,
    );
    return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Get(':messageId/export-url')
  @ApiOperation({
    summary:
      'Get a short-lived public URL to download/view an AI answer as a .docx file',
  })
  async getExportUrl(
    @Param('sessionId') sessionId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: User,
  ) {
    const url = await this.chatMessageExportService.getExportUrl(
      user.id,
      +sessionId,
      messageId,
    );
    return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
  }

  // The .docx itself, for the signed-in owner: the mobile app downloads it
  // through the API it already talks to and opens it on the phone, so it
  // needs neither BACKEND_PUBLIC_URL (localhost in development, out of a
  // phone's reach) nor the Office viewer, which only works once the
  // backend has a public domain.
  @Get(':messageId/export')
  @ApiOperation({
    summary: 'Download an AI answer as a .docx file (signed-in owner only)',
  })
  async downloadExport(
    @Param('sessionId') sessionId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, fileName } =
      await this.chatMessageExportService.buildExport(
        user.id,
        +sessionId,
        messageId,
      );
    res.setHeader('Content-Type', DOCX_MIME_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.send(buffer);
  }

  // The answer's tables as an Excel file (one sheet per table), for the
  // "Xuất Excel" button of the web and the app.
  @Get(':messageId/export/xlsx')
  @ApiOperation({
    summary:
      'Download the tables of an AI answer as an .xlsx file, one sheet per table (signed-in owner only; 400 when the answer has no table)',
  })
  async downloadExcelExport(
    @Param('sessionId') sessionId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, fileName } =
      await this.chatMessageExportService.buildExcelExport(
        user.id,
        +sessionId,
        messageId,
      );
    res.setHeader('Content-Type', XLSX_MIME_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.send(buffer);
  }

  // The same Word file as a PDF, which the mobile app shows in its own
  // viewer: an Android phone often has no app that opens .docx, so handing
  // it the Word file to "view" failed there.
  @Get(':messageId/export/pdf')
  @ApiOperation({
    summary:
      'An AI answer as a PDF of its Word export, to view in the app (signed-in owner only)',
  })
  async viewExportAsPdf(
    @Param('sessionId') sessionId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, fileName } =
      await this.chatMessageExportService.buildExportPdf(
        user.id,
        +sessionId,
        messageId,
      );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.send(buffer);
  }

  @Post('stream')
  @ApiOperation({
    summary:
      'Send a message and stream the AI reply (and the session title, if this is the first message) as SSE',
  })
  async addMessageStream(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: User,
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
    } catch (error: unknown) {
      res.write(
        formatSseEvent({
          type: 'error',
          message:
            (error instanceof Error && error.message) ||
            HttpMessage.INTERNAL_SERVER_ERROR,
        }),
      );
    } finally {
      res.end();
    }
  }
}
