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
import { ConsultationLifecycleService } from './consultation-lifecycle.service';
import { consultationSlugPipe } from './consultation.controller';
import {
  AdminConsultation,
  AdminConsultationMessage,
} from './consultation.mapper';
import {
  AdminConsultationDetail,
  ConsultationService,
} from './consultation.service';
import { RequiredReasonDto } from './dto/consultation-action.dto';
import { QueryAdminConsultationsDto } from './dto/query-consultation.dto';

// Watching every consultation. Read-only but for one decision: a
// consultation past its time with no outcome, whose lawyer did join (one
// who never joined is cancelled by the noShow run), can be cancelled with
// a full refund once its messages have been read (phase2-data-model.md
// §7). A dispute is decided on its report (/admin/reports).
@ApiTags('Consultation Admin')
@Controller('admin/consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ConsultationAdminController {
  constructor(
    private readonly consultationService: ConsultationService,
    private readonly lifecycleService: ConsultationLifecycleService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'All consultations, newest booking first; filter by status, money, mode, start date, names and emails',
    description:
      'tab=overdue: in progress past the end with no outcome, longest overdue first. `overdueSince` marks those rows on either tab.',
  })
  async findAll(
    @Query() query: QueryAdminConsultationsDto,
  ): Promise<ResponseData<AdminConsultation>> {
    const { items, meta } =
      await this.consultationService.findAllForAdmin(query);
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get(':slug')
  @ApiOperation({
    summary:
      'One consultation with its event log, review (hidden too) and reports',
  })
  async findOne(
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<AdminConsultationDetail>> {
    const consultation = await this.consultationService.findOneForAdmin(slug);
    return new ResponseData(consultation, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug/messages')
  @ApiOperation({
    summary: "The consultation's messages, oldest first",
    description:
      'Only while they are evidence for a decision: past its time with no outcome, disputed, or reported (403 otherwise).',
  })
  async findMessages(
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<AdminConsultationMessage[]>> {
    const messages =
      await this.consultationService.findTranscriptForAdmin(slug);
    return new ResponseData<AdminConsultationMessage[]>(
      messages,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':slug/cancel')
  @ApiOperation({
    summary:
      'Cancel a consultation past its time with no outcome, refunding the client in full',
    description:
      'The reason is required and shown to both sides. 409 unless it is in progress past its end.',
  })
  async cancel(
    @CurrentUser() admin: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: RequiredReasonDto,
  ): Promise<ResponseData<AdminConsultationDetail>> {
    await this.lifecycleService.cancelByAdmin(admin.id, slug, dto.reason);
    const consultation = await this.consultationService.findOneForAdmin(slug);
    return new ResponseData(
      consultation,
      HttpStatus.OK,
      'consultation.adminCancelled',
    );
  }
}
