import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { QueryEarningsDto } from './dto/earnings.dto';
import { EarningsRow, EarningsSummary } from './earnings.mapper';
import { EarningsService } from './earnings.service';

// The lawyer's own earnings, in the lawyer portal.
@ApiTags('Earnings')
@Controller('lawyer/earnings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LAWYER)
@ApiBearerAuth()
export class EarningsController {
  constructor(private readonly earningsService: EarningsService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'What I have earned, and what is still waiting',
    description:
      'Withdrawable now, released but inside the dispute window (with the date it ends), earned over all time with the fee taken, and the price still held for consultations under way.',
  })
  async getSummary(
    @CurrentUser() user: User,
  ): Promise<ResponseData<EarningsSummary>> {
    const summary = await this.earningsService.getSummary(user.id);
    return new ResponseData(summary, HttpStatus.OK, HttpMessage.OK);
  }

  @Get()
  @ApiOperation({ summary: 'My earnings per consultation, newest first' })
  async getRows(
    @CurrentUser() user: User,
    @Query() query: QueryEarningsDto,
  ): Promise<ResponseData<EarningsRow[]>> {
    const { items, meta } = await this.earningsService.getRows(user.id, query);
    return new ResponseData<EarningsRow[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }
}
