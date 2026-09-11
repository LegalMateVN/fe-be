import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { DashboardService } from './dashboard.service';
import { DailyStatsQueryDto } from './dto/daily-stats-query.dto';
import { DailyStatsDto, DashboardStatsDto } from './dto/dashboard-stats.dto';

@ApiTags('Dashboard')
@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Get admin dashboard statistics',
    description:
      'Admin-only endpoint. Returns headline totals with month-over-month growth, ' +
      'a monthly question-volume series, a settled document status breakdown, ' +
      'live in-progress document counts, a document type breakdown, monthly ' +
      'token usage and response time series, the top active users this month, ' +
      'and an all-time breakdown of AI answers by thinking level.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Dashboard statistics loaded successfully.',
  })
  async getStats(): Promise<ResponseData<DashboardStatsDto>> {
    const stats = await this.dashboardService.getStats();

    return new ResponseData<DashboardStatsDto>(
      stats,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get('daily-stats')
  @ApiOperation({
    summary: 'Get admin dashboard daily drill-down for one month',
    description:
      'Admin-only endpoint. Returns per-day question volume, token usage, and ' +
      'response time for the given month (YYYY-MM) — used to drill down from ' +
      "a point on the dashboard's monthly charts.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Daily statistics loaded successfully.',
  })
  async getDailyStats(
    @Query() query: DailyStatsQueryDto,
  ): Promise<ResponseData<DailyStatsDto>> {
    const stats = await this.dashboardService.getDailyStats(query.month);

    return new ResponseData<DailyStatsDto>(
      stats,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
