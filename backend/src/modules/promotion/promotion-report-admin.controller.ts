import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { PromotionReportQueryDto } from './dto/promotion-report.dto';
import {
  PromotionReport,
  PromotionReportService,
} from './promotion-report.service';

// The promotion reports (accountant-voucher.md V4): what vouchers cost and
// the fee given up to lower lawyer fees. Both staff roles read them.
@ApiTags('Promotion Fund Admin')
@Controller('admin/promotion-reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class PromotionReportAdminController {
  constructor(private readonly reports: PromotionReportService) {}

  @Get()
  @ApiOperation({
    summary: 'Voucher costs and fees waived over a time range',
    description:
      'Voucher costs by month and campaign (net of refunds), client–lawyer pairs with several voucher consultations, and the platform fee given up to lower lawyer fees by month and programme.',
  })
  async report(
    @Query() query: PromotionReportQueryDto,
  ): Promise<ResponseData<PromotionReport>> {
    return new ResponseData(
      await this.reports.report(query.from, query.to),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
