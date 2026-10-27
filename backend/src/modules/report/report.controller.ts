import {
  Body,
  Controller,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { consultationSlugPipe } from '../consultation/consultation.controller';
import { User } from '../user/entities/user.entity';
import { CreateReportDto } from './dto/report.dto';
import { ConsultationReport } from './report.mapper';
import { ReportService } from './report.service';

// The client reporting the lawyer of one of their consultations, or
// disputing it (category dispute_refund).
@ApiTags('Reports')
@Controller('consultations/:slug/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@ApiBearerAuth()
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Post()
  @ApiOperation({
    summary:
      'Report the lawyer, or dispute a completed consultation while its earning is on hold (freezes it until an admin decides)',
  })
  async create(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: CreateReportDto,
  ): Promise<ResponseData<ConsultationReport>> {
    const report = await this.reportService.create(user.id, slug, dto);
    return new ResponseData(report, HttpStatus.CREATED, 'report.created');
  }
}
