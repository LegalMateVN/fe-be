import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { consultationSlugPipe } from '../consultation/consultation.controller';
import { AdminAssistantDataService } from './admin-assistant-data.service';
import { AssistantDataRole } from './assistant-data-role.decorator';
import { AssistantDataGuard } from './assistant-data.guard';
import {
  DaysQueryDto,
  FinanceQueryDto,
  TopLawyersQueryDto,
  UserLookupQueryDto,
} from './dto/admin-assistant-data.dto';
import { DateRangeQueryDto } from './dto/assistant-data.dto';

// What the AI service reads while answering an admin's question about the
// platform (staff-ai-assistant.md §11). Only a data token signed for an
// admin opens these routes. Not throttled per IP, for the same reason as
// the lawyer's routes (one AI service address, a fresh token per call).
@ApiTags('Assistant data')
@Controller('assistant-data/admin')
@UseGuards(AssistantDataGuard)
@AssistantDataRole(Role.ADMIN)
@SkipThrottle()
@ApiBearerAuth()
export class AdminAssistantDataController {
  constructor(private readonly service: AdminAssistantDataService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'New accounts, lawyer approvals and bookings in a date range',
  })
  async overview(@Query() query: DateRangeQueryDto) {
    return ok(await this.service.overview(query.from, query.to, new Date()));
  }

  @Get('finance')
  @ApiOperation({
    summary: 'The finance screen now, plus the money moved per period',
  })
  async finance(@Query() query: FinanceQueryDto) {
    return ok(await this.service.finance(query, new Date()));
  }

  @Get('pending')
  @ApiOperation({
    summary:
      'Profiles to review, withdrawals, open reports, overdue consultations',
  })
  async pending() {
    return ok(await this.service.pending(new Date()));
  }

  @Get('top-lawyers')
  @ApiOperation({
    summary: 'Lawyers ranked by earnings, consultations or rating',
  })
  async topLawyers(@Query() query: TopLawyersQueryDto) {
    return ok(await this.service.topLawyers(query, new Date()));
  }

  @Get('areas')
  @ApiOperation({
    summary: 'Per practice area: AI questions, bookings, approved lawyers',
  })
  async areas(@Query() query: DaysQueryDto) {
    return ok(await this.service.areas(query.days, new Date()));
  }

  @Get('consultations/:slug')
  @ApiOperation({ summary: 'One consultation: people, money, outcome, log' })
  async consultation(@Param('slug', consultationSlugPipe) slug: string) {
    return ok(await this.service.consultation(slug));
  }

  @Get('users')
  @ApiOperation({ summary: 'Accounts by exact email or part of the name' })
  async users(@Query() query: UserLookupQueryDto) {
    return ok(await this.service.users(query.query));
  }

  @Get('documents')
  @ApiOperation({ summary: 'The document library by ingestion state' })
  async documents() {
    return ok(await this.service.documents());
  }

  @Get('questions')
  @ApiOperation({
    summary: 'AI question statistics and the latest unanswered questions',
  })
  async questions(@Query() query: DaysQueryDto) {
    return ok(await this.service.questions(query.days));
  }
}

function ok<T>(data: T): ResponseData<T> {
  return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
}
