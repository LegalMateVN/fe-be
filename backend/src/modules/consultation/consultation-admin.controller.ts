import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { consultationSlugPipe } from './consultation.controller';
import { AdminConsultation } from './consultation.mapper';
import {
  AdminConsultationDetail,
  ConsultationService,
} from './consultation.service';
import { QueryAdminConsultationsDto } from './dto/query-consultation.dto';

// Watching every consultation, read-only: nothing here changes one. A
// dispute is decided on its report (/admin/reports), and acting on an
// overdue consultation waits for the no-show evidence of step 6
// (phase2-data-model.md §7).
@ApiTags('Consultation Admin')
@Controller('admin/consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ConsultationAdminController {
  constructor(private readonly consultationService: ConsultationService) {}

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
}
