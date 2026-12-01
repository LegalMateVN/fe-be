import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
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
import { ChatFeedbackService } from './chat-feedback.service';
import { AdminFeedbackQueryDto } from './dto/admin-feedback-query.dto';
import { SetFeedbackDto } from './dto/set-feedback.dto';

@ApiTags('Chat Messages')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('chats/messages')
export class ChatFeedbackController {
  constructor(private readonly chatFeedback: ChatFeedbackService) {}

  @Post(':messageId/feedback')
  @ApiOperation({
    summary: 'Rate an AI answer 👍/👎 (rating=null clears it)',
    description:
      'Only the owner of the chat session, only on assistant messages. ' +
      'Rating again replaces the previous rating. A reason is only kept ' +
      'with 👎.',
  })
  async setFeedback(
    @Param('messageId') messageId: string,
    @CurrentUser() user: User,
    @Body() dto: SetFeedbackDto,
  ) {
    const data = await this.chatFeedback.setFeedback(user.id, messageId, dto);
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }
}

@ApiTags('Chat feedback (admin)')
@Controller('admin/chat-feedback')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class AdminChatFeedbackController {
  constructor(private readonly chatFeedback: ChatFeedbackService) {}

  @Get()
  @ApiOperation({
    summary: 'List 👍/👎 ratings of AI answers, newest first',
    description:
      'Each row has the question, the answer, the reason and the AI ' +
      'request_id (to look the turn up in node_metrics).',
  })
  async list(@Query() query: AdminFeedbackQueryDto) {
    return new ResponseData(
      await this.chatFeedback.listForAdmin(query),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
