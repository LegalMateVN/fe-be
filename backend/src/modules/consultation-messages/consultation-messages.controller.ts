import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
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
  ConsultationMessagesService,
  CurrentCallView,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MessageView,
  MessageViewer,
} from './consultation-messages.service';
import {
  MessageHistoryQueryDto,
  SendFileDto,
  SendMessageDto,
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
    );
    return new ResponseData(message, HttpStatus.CREATED, HttpMessage.CREATED);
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
    );
    return new ResponseData(message, HttpStatus.CREATED, HttpMessage.CREATED);
  }
}

function viewer(user: User): MessageViewer {
  return { userId: user.id, isLawyer: user.role === Role.LAWYER };
}
