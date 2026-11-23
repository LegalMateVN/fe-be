import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PageOptionsDto } from 'src/common/pagination';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { Notification } from './entities/notification.entity';
import { NotificationService } from './notification.service';
import { User } from '../user/entities/user.entity';

// Any logged-in role. Until the realtime gateway lands (step 6) the FE polls
// unread-count to update the bell badge.
@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'List my notifications, newest first' })
  async findMine(
    @CurrentUser() user: User,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<Notification>> {
    const { items, meta } = await this.notificationService.findForUser(
      user.id,
      query,
    );
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count my unread notifications' })
  async countUnread(
    @CurrentUser() user: User,
  ): Promise<ResponseData<{ count: number }>> {
    const count = await this.notificationService.countUnread(user.id);
    return new ResponseData({ count }, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all my notifications as read' })
  async markAllRead(@CurrentUser() user: User): Promise<ResponseData<null>> {
    await this.notificationService.markAllRead(user.id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one of my notifications as read' })
  async markRead(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    await this.notificationService.markRead(user.id, id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }
}
