import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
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
import { BulkPayoutDto, ConfirmManualBatchDto } from './dto/withdrawal.dto';
import { PayoutBatchService } from './payout-batch.service';
import { sendPdf } from './payout-statement.response';
import {
  ManualBatchResult,
  PayoutBatchDetailResponse,
  PayoutBatchResponse,
} from './withdrawal.mapper';

// The payout batches (accountant-voucher.md § A4): what was sent together
// and the statement the admin signs. The admin only looks; the accountant
// also makes, settles and cancels the batches paid by hand (§ A4.2). A
// PayOS batch is made from the queue (POST /admin/withdrawals/payouts).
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

  @Post('manual')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Take requests out of the queue to pay them by hand, as one batch',
    description:
      'The requests still waiting become `processing` in a new open manual batch: their owners can no longer cancel them and PayOS is never asked about them. The others are listed as skipped.',
  })
  async createManual(
    @CurrentUser() accountant: User,
    @Body() dto: BulkPayoutDto,
  ): Promise<ResponseData<ManualBatchResult>> {
    const result = await this.payoutBatchService.createManualBatch(
      dto.ids,
      accountant.id,
    );
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/confirm')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Settle lines of a manual batch: transferred or failed',
    description:
      'A transferred line is paid (the money leaves ESCROW, the owner is told); a failed one goes back to the queue with its reason. The batch is confirmed once no line is left waiting.',
  })
  async confirmManual(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmManualBatchDto,
  ): Promise<ResponseData<PayoutBatchDetailResponse>> {
    const batch = await this.payoutBatchService.confirmManualBatch(
      id,
      accountant.id,
      dto,
    );
    return new ResponseData(batch, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/cancel')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel a manual batch before anything was transferred',
    description:
      'Every line goes back to the queue. Refused once any line has been settled.',
  })
  async cancelManual(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<PayoutBatchDetailResponse>> {
    const batch = await this.payoutBatchService.cancelManualBatch(
      id,
      accountant.id,
    );
    return new ResponseData(batch, HttpStatus.OK, HttpMessage.OK);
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
