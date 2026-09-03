import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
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
import { DashboardStatsDto } from './dto/dashboard-stats.dto';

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
      'a monthly question-volume series, and a document status breakdown.',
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
}
