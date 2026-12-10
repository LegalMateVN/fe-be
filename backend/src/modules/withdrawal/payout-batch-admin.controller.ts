import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { PageOptionsDto } from 'src/common/pagination';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { PayoutBatchService } from './payout-batch.service';
import { sendPdf } from './payout-statement.response';
import {
  PayoutBatchDetailResponse,
  PayoutBatchResponse,
} from './withdrawal.mapper';

// The payout batches (accountant-voucher.md § A4): what was sent together
// and the statement the admin signs. Read-only, so the admin sees them too;
// batches are made from the withdrawal queue (POST /admin/withdrawals/payouts).
@ApiTags('Withdrawals Admin')
@Controller('admin/payout-batches')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class PayoutBatchAdminController {
  constructor(private readonly payoutBatchService: PayoutBatchService) {}

  @Get()
  @ApiOperation({ summary: 'List payout batches, newest first' })
  async findAll(
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<PayoutBatchResponse[]>> {
    const { items, meta } = await this.payoutBatchService.findAll(query);
    return new ResponseData<PayoutBatchResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'One payout batch and its requests' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<PayoutBatchDetailResponse>> {
    const batch = await this.payoutBatchService.findOne(id);
    return new ResponseData(batch, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id/statement')
  @ApiOperation({
    summary: "The batch's payout statement, as a PDF",
    description:
      'For the admin to sign (§ A4.4). Add ?download=1 to save it instead of opening it.',
  })
  async statement(
    @CurrentUser() staff: User,
    @Param('id', ParseIntPipe) id: number,
    @Query('download') download: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    sendPdf(
      res,
      await this.payoutBatchService.batchStatement(id, staff.id),
      Boolean(download),
    );
  }
}
