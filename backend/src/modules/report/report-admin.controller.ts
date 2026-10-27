import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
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
import { QueryAdminReportsDto, ResolveReportDto } from './dto/report.dto';
import { AdminReport } from './report.mapper';
import { ReportService } from './report.service';

// The reports and disputes queue: what clients said, the consultation it's
// about, and the decision (with a refund for a dispute decided for the
// client).
@ApiTags('Report Admin')
@Controller('admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ReportAdminController {
  constructor(private readonly reportService: ReportService) {}

  @Get()
  @ApiOperation({
    summary:
      'Open reports (oldest first) or closed ones (latest first); filter by category, search names and emails',
  })
  async findAll(
    @Query() query: QueryAdminReportsDto,
  ): Promise<ResponseData<AdminReport>> {
    const { items, meta } = await this.reportService.findAllForAdmin(query);
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One report with the consultation it is about' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<AdminReport>> {
    const report = await this.reportService.findOneForAdmin(id);
    return new ResponseData(report, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/review')
  @ApiOperation({ summary: 'Take an open report: open → reviewing' })
  async review(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<AdminReport>> {
    const report = await this.reportService.markReviewing(id);
    return new ResponseData(report, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/resolve')
  @ApiOperation({
    summary:
      'Close a report. A dispute: dismissed (the lawyer keeps the earning) or resolved with refundAmount back to the client',
  })
  async resolve(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveReportDto,
  ): Promise<ResponseData<AdminReport>> {
    const report = await this.reportService.resolve(id, admin.id, dto);
    return new ResponseData(report, HttpStatus.OK, 'report.resolved');
  }
}
