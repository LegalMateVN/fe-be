import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { throttleLimit } from 'src/guards/throttler.guard';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { t } from '../../i18n/messages';
import { NotFoundException } from '@nestjs/common';
import { User } from '../user/entities/user.entity';
import { MAX_CONSULTATION_ATTACHMENT_SIZE } from './consultation-attachment.service';
import {
  ChatRoom,
  ChatThread,
  ChatThreadPage,
  ConsultationMessagesService,
  CurrentCallView,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MessageView,
  MessageViewer,
  RECALL_WINDOW_HOURS,
} from './consultation-messages.service';
import {
  InboxPageQueryDto,
  MessageChangesQueryDto,
  MessageHistoryQueryDto,
  ReactDto,
  SendFileDto,
  SendMessageDto,
  SendVoiceDto,
} from './dto/message.dto';

const conversationSlugPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(t('conversation.notFound')),
});

// Uploads have their own, lower limit, counted the same way as the other
// upload routes (see throttleLimit).
const UPLOAD_RATE_LIMIT = {
  default: { limit: throttleLimit('UPLOAD_THROTTLE_LIMIT', 10), ttl: 60_000 },
};

// The chat between a client and a lawyer. Both roles use the same routes:
// the thread itself says which side the caller is on, so the lawyer
// portal and the public site share one service
// (phase2-data-model.md §3.2).
@ApiTags('Consultation chat')
@Controller('conversations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class ConsultationMessagesController {
  constructor(private readonly messages: ConsultationMessagesService) {}

  @Get()
  @ApiOperation({ summary: 'My conversations, newest spoken first' })
  async inbox(@CurrentUser() user: User): Promise<ResponseData<ChatThread>> {
    const threads = await this.messages.inbox(viewer(user));
    return new ResponseData(threads, HttpStatus.OK, HttpMessage.OK);
  }

  // Declared above :slug, like the routes below. The web's thread column
  // reads the inbox a page at a time; GET /conversations stays whole for
  // the mobile app.
  @Get('threads')
  @ApiOperation({
    summary: 'One page of my conversations, newest spoken first',
    description:
      "Pass the previous response's nextCursor as cursor for the next page; q filters by the other side's name.",
  })
  async inboxPage(
    @CurrentUser() user: User,
    @Query() query: InboxPageQueryDto,
  ): Promise<ResponseData<ChatThreadPage>> {
    const page = await this.messages.inboxPage(viewer(user), {
      cursor: query.cursor,
      limit: query.limit,
      search: query.q,
    });
    return new ResponseData(page, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'How many messages I have not read' })
  async unread(
    @CurrentUser() user: User,
  ): Promise<ResponseData<{ count: number }>> {
    const count = await this.messages.unreadCount(user.id);
    return new ResponseData({ count }, HttpStatus.OK, HttpMessage.OK);
  }

  // Declared above :slug so the word is not read as a conversation slug.
  @Get('current-call')
  @ApiOperation({
    summary: 'The call I am in or being rung about right now, if any',
  })
  async currentCall(
    @CurrentUser() user: User,
  ): Promise<ResponseData<CurrentCallView | null>> {
    const call = await this.messages.currentCall(viewer(user));
    return new ResponseData(call, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug')
  @ApiOperation({
    summary:
      'One conversation: the other side, the consultation in progress, and whether I may send',
  })
  async room(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
  ): Promise<ResponseData<ChatRoom>> {
    const room = await this.messages.room(viewer(user), slug);
    return new ResponseData(room, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug/messages')
  @ApiOperation({ summary: 'This conversation, newest message first' })
  async history(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Query() query: MessageHistoryQueryDto,
  ): Promise<
    ResponseData<{ messages: MessageView[]; nextBefore: string | null }>
  > {
    const page = await this.messages.history(
      viewer(user),
      slug,
      query.before,
      query.limit ?? 0,
    );
    return new ResponseData(page, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug/messages/changes')
  @ApiOperation({
    summary:
      'Messages of this conversation changed (read, reacted to, unsent) after a moment',
  })
  async changes(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Query() query: MessageChangesQueryDto,
  ): Promise<ResponseData<{ messages: MessageView[] }>> {
    const page = await this.messages.changes(
      viewer(user),
      slug,
      new Date(query.since),
      query.limit ?? 0,
    );
    return new ResponseData(page, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':slug/open')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Entering the room: marks the other side read and records that I turned up',
  })
  async open(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
  ): Promise<void> {
    await this.messages.open(viewer(user), slug);
  }

  @Post(':slug/messages')
  @ApiOperation({
    summary: 'Send a message (only while a consultation is in progress)',
  })
  async send(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Body() dto: SendMessageDto,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.send(
      viewer(user),
      slug,
      dto.content,
      dto.clientMessageId,
      dto.replyToId ?? null,
    );
    return new ResponseData(message, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  // A voice clip, uploaded and sent in one request like a file.
  @Post(':slug/messages/voice')
  @Throttle(UPLOAD_RATE_LIMIT)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'durationMs', 'clientMessageId'],
      properties: {
        file: { type: 'string', format: 'binary' },
        durationMs: { type: 'integer' },
        clientMessageId: { type: 'string', format: 'uuid' },
        replyToId: { type: 'string' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_CONSULTATION_ATTACHMENT_SIZE + 1 },
    }),
  )
  @ApiOperation({
    summary: 'Send a voice message (only while a consultation is in progress)',
  })
  async sendVoice(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: SendVoiceDto,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.sendVoice(
      viewer(user),
      slug,
      file,
      dto.durationMs,
      dto.clientMessageId,
      dto.replyToId ?? null,
    );
    return new ResponseData(message, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Put(':slug/messages/:id/reaction')
  @ApiOperation({ summary: 'React to a message (replaces my earlier one)' })
  async react(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Param('id') id: string,
    @Body() dto: ReactDto,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.react(
      viewer(user),
      slug,
      id,
      dto.emoji,
    );
    return new ResponseData(message, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':slug/messages/:id/reaction')
  @ApiOperation({ summary: 'Take my reaction off a message' })
  async unreact(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Param('id') id: string,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.react(viewer(user), slug, id, null);
    return new ResponseData(message, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':slug/messages/:id/recall')
  @ApiOperation({
    summary: `Unsend my own message (within ${RECALL_WINDOW_HOURS} hours); it stays on record`,
  })
  async recall(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @Param('id') id: string,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.recall(viewer(user), slug, id);
    return new ResponseData(message, HttpStatus.OK, HttpMessage.OK);
  }

  // One request uploads the file and sends the message
  // (phase2-data-model.md §3.2): there is no "attached but unsent" state
  // to clean up, and the file is checked against the same rule as a text
  // message before it is stored.
  @Post(':slug/messages/file')
  @Throttle(UPLOAD_RATE_LIMIT)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files', 'clientMessageId'],
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
        caption: { type: 'string' },
        clientMessageId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('files', MAX_ATTACHMENTS_PER_MESSAGE, {
      storage: memoryStorage(),
      // Stops an oversized upload before it is buffered in memory;
      // ConsultationAttachmentService repeats the check with a localized
      // message.
      limits: { fileSize: MAX_CONSULTATION_ATTACHMENT_SIZE + 1 },
    }),
  )
  @ApiOperation({
    summary: 'Send files (only while a consultation is in progress)',
  })
  async sendFile(
    @CurrentUser() user: User,
    @Param('slug', conversationSlugPipe) slug: string,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body() dto: SendFileDto,
  ): Promise<ResponseData<MessageView>> {
    const message = await this.messages.sendFile(
      viewer(user),
      slug,
      files,
      dto.caption ?? '',
      dto.clientMessageId,
      dto.replyToId ?? null,
    );
    return new ResponseData(message, HttpStatus.CREATED, HttpMessage.CREATED);
  }
}

function viewer(user: User): MessageViewer {
  return { userId: user.id, isLawyer: user.role === Role.LAWYER };
}
