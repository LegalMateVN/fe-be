import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { PageOptionsDto } from 'src/common/pagination';
import { FinanceTransactionQueryDto } from './dto/finance.dto';
import {
  FinanceSummary,
  FinanceTransaction,
  HeldConsultation,
} from './finance.mapper';
import { FinanceService } from './finance.service';

// The platform's money, for admins only.
@ApiTags('Finance Admin')
@Controller('admin/finance')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Where the money sits and what has flowed through',
    description:
      "Includes §6's invariant: balanced is false when the wallets and the ledger disagree.",
  })
  async getSummary(): Promise<ResponseData<FinanceSummary>> {
    const summary = await this.financeService.getSummary();
    return new ResponseData(summary, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('held-consultations')
  @ApiOperation({
    summary: 'Consultations whose price is still held in ESCROW',
    description:
      'Longest overdue first: a consultation whose time is up and whose outcome never came keeps the money until someone acts, because the cron only reminds the lawyer. `overdueSince` marks those rows.',
  })
  async getHeldConsultations(
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<HeldConsultation[]>> {
    const { items, meta } =
      await this.financeService.getHeldConsultations(query);
    return new ResponseData<HeldConsultation[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get('transactions')
  @ApiOperation({ summary: 'The whole ledger, newest first' })
  async getTransactions(
    @Query() query: FinanceTransactionQueryDto,
  ): Promise<ResponseData<FinanceTransaction[]>> {
    const { items, meta } = await this.financeService.getTransactions(query);
    return new ResponseData<FinanceTransaction[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }
}
