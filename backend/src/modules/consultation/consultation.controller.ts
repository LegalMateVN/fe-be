import {
  Body,
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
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
import { t } from 'src/i18n/messages';
import { VoucherOptionsResponse } from '../promotion/user-voucher.mapper';
import { User } from '../user/entities/user.entity';
import { ConsultationBookingService } from './consultation-booking.service';
import { ConsultationLifecycleService } from './consultation-lifecycle.service';
import { ClientConsultation } from './consultation.mapper';
import {
  ClientConsultationDetail,
  ConsultationService,
} from './consultation.service';
import { OptionalReasonDto } from './dto/consultation-action.dto';
import {
  CreateConsultationDto,
  CreateInstantConsultationDto,
  VoucherOptionsQueryDto,
} from './dto/create-consultation.dto';
import { QueryClientConsultationsDto } from './dto/query-consultation.dto';

// A malformed slug is "no such consultation", not a 400 — and never
// reaches Postgres, which would fail the uuid cast with a 500.
export const consultationSlugPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(t('consultation.notFound')),
});

// The client's side of hiring a lawyer. Only clients book: lawyers and
// admins have their own portals (phase2-data-model.md §2).
@ApiTags('Consultations')
@Controller('consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@ApiBearerAuth()
export class ConsultationController {
  constructor(
    private readonly bookingService: ConsultationBookingService,
    private readonly lifecycleService: ConsultationLifecycleService,
    private readonly consultationService: ConsultationService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'My consultations: upcoming (soonest first) or past',
  })
  async findAll(
    @CurrentUser() user: User,
    @Query() query: QueryClientConsultationsDto,
  ): Promise<ResponseData<ClientConsultation>> {
    const { items, meta } = await this.consultationService.findForClient(
      user.id,
      query,
    );
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  // Before ':slug', which would take "voucher-options" for a slug.
  @Get('voucher-options')
  @ApiOperation({
    summary:
      "The booking step's vouchers: what each of mine would take off this service, usable ones first, biggest discount first",
  })
  async voucherOptions(
    @CurrentUser() user: User,
    @Query() query: VoucherOptionsQueryDto,
  ): Promise<ResponseData<VoucherOptionsResponse>> {
    const options = await this.bookingService.voucherOptions(user.id, query);
    return new ResponseData(options, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'One of my consultations' })
  async findOne(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<ClientConsultation>> {
    const consultation = await this.consultationService.findOneForClient(
      user.id,
      slug,
    );
    return new ResponseData(consultation, HttpStatus.OK, HttpMessage.OK);
  }

  @Post()
  @ApiOperation({
    summary:
      "Book a scheduled consultation: holds the price from the wallet and waits for the lawyer's answer",
  })
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateConsultationDto,
  ): Promise<ResponseData<ClientConsultation>> {
    const consultation = await this.bookingService.bookScheduled(user.id, dto);
    return new ResponseData(
      consultation,
      HttpStatus.CREATED,
      'consultation.requested',
    );
  }

  @Post('instant')
  @ApiOperation({
    summary:
      'Ask a lawyer who is available now for an instant consultation: holds the price and rings them for instantResponseSeconds',
    description:
      'Refused (409) unless the lawyer has "available now" on and is not in a consultation. Accepting starts it at once; unanswered, it expires with a full refund.',
  })
  async createInstant(
    @CurrentUser() user: User,
    @Body() dto: CreateInstantConsultationDto,
  ): Promise<ResponseData<ClientConsultation>> {
    const consultation = await this.bookingService.bookInstant(user.id, dto);
    return new ResponseData(
      consultation,
      HttpStatus.CREATED,
      'consultation.instantRequested',
    );
  }

  @Post(':slug/cancel')
  @ApiOperation({
    summary:
      'Cancel a request or an accepted booking, up to cancelCutoffMinutes before the start; full refund',
  })
  async cancel(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: OptionalReasonDto,
  ): Promise<ResponseData<ClientConsultation>> {
    await this.lifecycleService.cancel(
      'client',
      user.id,
      slug,
      dto.reason ?? null,
    );
    const consultation = await this.consultationService.findOneForClient(
      user.id,
      slug,
    );
    return new ResponseData(
      consultation,
      HttpStatus.OK,
      'consultation.cancelled',
    );
  }

  @Post(':slug/cancel-absent')
  @ApiOperation({
    summary:
      'Cancel a running consultation whose lawyer has not turned up (no message, no call) noShowCancelMinutes after the start; full refund, counted as a no-show',
  })
  async cancelForAbsence(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<ClientConsultationDetail>> {
    await this.lifecycleService.cancelForAbsence(user.id, slug);
    const consultation = await this.consultationService.findOneForClient(
      user.id,
      slug,
    );
    return new ResponseData(
      consultation,
      HttpStatus.OK,
      'consultation.cancelledForAbsence',
    );
  }
}
