import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import {
  ConsultationMessagesService,
  SyncedMessage,
} from './consultation-messages.service';
import { ChatSyncQueryDto } from './dto/message.dto';

// Where a hint sends the client (phase2-data-model.md §4, realtime). Also
// the whole of chat when Agora is off: the frontend asks on a timer
// instead.
//
// Lives next to the messages rather than in RealtimeModule so the
// dependency only ever points one way (messages → realtime).
@ApiTags('Realtime')
@Controller('realtime')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class RealtimeSyncController {
  constructor(private readonly messages: ConsultationMessagesService) {}

  @Get('chat-sync')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'My messages, newest first — call it without a cursor after login, after reconnecting, after a verified hint and on a timer; follow nextCursor until null',
  })
  async chatSync(
    @CurrentUser() user: User,
    @Query() query: ChatSyncQueryDto,
  ): Promise<
    ResponseData<{ messages: SyncedMessage[]; nextCursor: string | null }>
  > {
    const page = await this.messages.sync(
      user.id,
      query.cursor,
      query.limit ?? 0,
    );
    return new ResponseData(page, HttpStatus.OK, HttpMessage.OK);
  }
}
