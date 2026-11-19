import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { AssistantDataRole } from './assistant-data-role.decorator';
import { AssistantDataGuard } from './assistant-data.guard';
import {
  ClientHistoryQueryDto,
  ClientsQueryDto,
  DateRangeQueryDto,
  EarningsQueryDto,
  FreeSlotsQueryDto,
  ScheduleQueryDto,
} from './dto/assistant-data.dto';
import { User } from '../user/entities/user.entity';
import { LawyerAssistantDataService } from './lawyer-assistant-data.service';

// What the AI service reads while answering a lawyer's question about their
// own practice (staff-ai-assistant.md §5). Only a data token signed for a
// lawyer opens these routes, and the lawyer is always the token's subject.
// Not throttled per IP: every call comes from the AI service's one address
// for all users, and each needs a token the backend signed a moment ago.
@ApiTags('Assistant data')
@Controller('assistant-data/lawyer')
@UseGuards(AssistantDataGuard)
@AssistantDataRole(Role.LAWYER)
@SkipThrottle()
@ApiBearerAuth()
export class LawyerAssistantDataController {
  constructor(private readonly service: LawyerAssistantDataService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Who is asking: my name and public slug',
  })
  async me(@CurrentUser() user: User) {
    return ok(await this.service.me(user.id));
  }

  @Get('consultations')
  @ApiOperation({ summary: 'My consultations starting in a date range' })
  async schedule(@CurrentUser() user: User, @Query() query: ScheduleQueryDto) {
    return ok(await this.service.schedule(user.id, query, new Date()));
  }

  @Get('pending')
  @ApiOperation({
    summary: 'Requests to answer, outcomes to submit, open disputes',
  })
  async pending(@CurrentUser() user: User) {
    return ok(await this.service.pending(user.id, new Date()));
  }

  @Get('earnings')
  @ApiOperation({ summary: 'My balance and earnings per period' })
  async earnings(@CurrentUser() user: User, @Query() query: EarningsQueryDto) {
    return ok(await this.service.earnings(user.id, query, new Date()));
  }

  @Get('clients')
  @ApiOperation({ summary: 'My clients in a date range, latest first' })
  async clients(@CurrentUser() user: User, @Query() query: ClientsQueryDto) {
    return ok(await this.service.clients(user.id, query, new Date()));
  }

  @Get('clients/history')
  @ApiOperation({ summary: 'My consultations with the clients of this name' })
  async clientHistory(
    @CurrentUser() user: User,
    @Query() query: ClientHistoryQueryDto,
  ) {
    return ok(await this.service.clientHistory(user.id, query.name));
  }

  @Get('reviews')
  @ApiOperation({ summary: 'My rating and the reviews of a date range' })
  async reviews(@CurrentUser() user: User, @Query() query: DateRangeQueryDto) {
    return ok(
      await this.service.reviews(user.id, query.from, query.to, new Date()),
    );
  }

  @Get('services')
  @ApiOperation({ summary: 'How each of my packages sold in a date range' })
  async services(@CurrentUser() user: User, @Query() query: DateRangeQueryDto) {
    return ok(
      await this.service.services(user.id, query.from, query.to, new Date()),
    );
  }

  @Get('wallet')
  @ApiOperation({ summary: 'My balance and latest withdrawals' })
  async wallet(@CurrentUser() user: User) {
    return ok(await this.service.wallet(user.id));
  }

  @Get('free-slots')
  @ApiOperation({ summary: 'My open, unbooked time over the next days' })
  async freeSlots(
    @CurrentUser() user: User,
    @Query() query: FreeSlotsQueryDto,
  ) {
    return ok(await this.service.freeSlots(user.id, query.days, new Date()));
  }
}

function ok<T>(data: T): ResponseData<T> {
  return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
}
