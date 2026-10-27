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
import { consultationSlugPipe } from './consultation.controller';
import { ConsultationLifecycleService } from './consultation-lifecycle.service';
import { LawyerConsultation } from './consultation.mapper';
import { ConsultationService } from './consultation.service';
import {
  OptionalReasonDto,
  RequiredReasonDto,
  SubmitSummaryDto,
} from './dto/consultation-action.dto';
import { QueryLawyerConsultationsDto } from './dto/query-consultation.dto';

// The lawyer's side: answering requests, cancelling, and sending the
// outcome that completes a consultation. Every action returns the updated
// consultation.
@ApiTags('Lawyer — Consultations')
@Controller('lawyer/consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LAWYER)
@ApiBearerAuth()
export class ConsultationLawyerController {
  constructor(
    private readonly lifecycleService: ConsultationLifecycleService,
    private readonly consultationService: ConsultationService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'My consultations: requests to answer, upcoming, or past (see the tab)',
  })
  async findAll(
    @CurrentUser() user: User,
    @Query() query: QueryLawyerConsultationsDto,
  ): Promise<ResponseData<LawyerConsultation>> {
    const { items, meta } = await this.consultationService.findForLawyer(
      user.id,
      query,
    );
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'One of my consultations' })
  async findOne(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<LawyerConsultation>> {
    return this.respond(user, slug, HttpMessage.OK);
  }

  @Post(':slug/accept')
  @ApiOperation({ summary: 'Accept a request before respondBy' })
  async accept(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<LawyerConsultation>> {
    await this.lifecycleService.accept(user.id, slug);
    return this.respond(user, slug, 'consultation.accepted');
  }

  @Post(':slug/reject')
  @ApiOperation({
    summary: 'Reject a request before respondBy; the client is refunded',
  })
  async reject(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: OptionalReasonDto,
  ): Promise<ResponseData<LawyerConsultation>> {
    await this.lifecycleService.reject(user.id, slug, dto.reason ?? null);
    return this.respond(user, slug, 'consultation.rejected');
  }

  @Post(':slug/cancel')
  @ApiOperation({
    summary:
      'Cancel an accepted booking up to cancelCutoffMinutes before the start, with a reason; the client is refunded',
  })
  async cancel(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: RequiredReasonDto,
  ): Promise<ResponseData<LawyerConsultation>> {
    await this.lifecycleService.cancel('lawyer', user.id, slug, dto.reason);
    return this.respond(user, slug, 'consultation.cancelled');
  }

  @Post(':slug/summary')
  @ApiOperation({
    summary:
      'Send the outcome (summary, legal basis, recommendations): completes the consultation and releases the earning',
  })
  async submitSummary(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: SubmitSummaryDto,
  ): Promise<ResponseData<LawyerConsultation>> {
    await this.lifecycleService.submitSummary(user.id, slug, dto);
    return this.respond(user, slug, 'consultation.completed');
  }

  private async respond(
    user: User,
    slug: string,
    message: string,
  ): Promise<ResponseData<LawyerConsultation>> {
    const consultation = await this.consultationService.findOneForLawyer(
      user.id,
      slug,
    );
    return new ResponseData(consultation, HttpStatus.OK, message);
  }
}
