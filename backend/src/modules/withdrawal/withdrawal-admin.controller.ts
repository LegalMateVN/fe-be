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
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import {
  BulkPayoutDto,
  PayWithdrawalDto,
  RejectWithdrawalDto,
  WithdrawalQueryDto,
} from './dto/withdrawal.dto';
import { PayoutBatchService } from './payout-batch.service';
import {
  AdminWithdrawalResponse,
  PayoutBatchPreview,
  PayoutBatchResult,
} from './withdrawal.mapper';
import { sendPdf } from './payout-statement.response';
import { WithdrawalService } from './withdrawal.service';

// The payout queue. The accountant decides either way; the transfer itself
// is made by hand and recorded here, or handed to PayOS (§3.3, "Chi hộ tự
// động"). The admin only looks: moving money is the accountant's job.
@ApiTags('Withdrawals Admin')
@Controller('admin/withdrawals')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class WithdrawalAdminController {
  constructor(
    private readonly withdrawalService: WithdrawalService,
    private readonly payoutBatchService: PayoutBatchService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List withdrawal requests, waiting ones first' })
  async findAll(
    @Query() query: WithdrawalQueryDto,
  ): Promise<ResponseData<AdminWithdrawalResponse[]>> {
    const { items, meta } = await this.withdrawalService.findAllForAdmin(query);
    return new ResponseData<AdminWithdrawalResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post(':id/pay')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark a request as paid',
    description:
      'Do this only after the bank transfer went through; the money leaves ESCROW for good.',
  })
  async pay(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayWithdrawalDto,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.pay(id, accountant.id, dto);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('payout-status')
  @ApiOperation({
    summary: 'Whether payouts can be sent to PayOS from this deployment',
  })
  payoutStatus(): ResponseData<{ available: boolean }> {
    return new ResponseData(
      { available: this.withdrawalService.payoutsAvailable() },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':id/payout')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send the transfer to PayOS',
    description:
      'The money stays in ESCROW until PayOS reports the transfer arrived; a request whose payout failed comes back to the queue with the reason.',
  })
  async payout(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.sendPayout(id, accountant.id);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }

  // ── Several at once (accountant-voucher.md § A4.1) ─────────────────────

  @Post('payouts/preview')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'What paying these requests through PayOS would do',
    description:
      'Which requests would be sent, which are left out and why, their total and the PayOS balance. Moves nothing.',
  })
  async previewPayouts(
    @Body() dto: BulkPayoutDto,
  ): Promise<ResponseData<PayoutBatchPreview>> {
    const preview = await this.payoutBatchService.preview(dto.ids);
    return new ResponseData(preview, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('payouts')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send several requests to PayOS, one after another',
    description:
      'Nothing is sent unless the PayOS balance covers all of them. Each request is its own payout with its own idempotency key; the answer says, for each, whether it was paid, is out at PayOS, was refused (with the reason) or was left out.',
  })
  async sendPayouts(
    @CurrentUser() accountant: User,
    @Body() dto: BulkPayoutDto,
  ): Promise<ResponseData<PayoutBatchResult>> {
    const result = await this.payoutBatchService.sendPayouts(
      dto.ids,
      accountant.id,
    );
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id/statement')
  @ApiOperation({
    summary: 'The payout statement for one request, as a PDF',
    description:
      'For the admin to sign (accountant-voucher.md § A4.4). Add ?download=1 to save it instead of opening it.',
  })
  async statement(
    @CurrentUser() staff: User,
    @Param('id', ParseIntPipe) id: number,
    @Query('download') download: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    sendPdf(
      res,
      await this.payoutBatchService.requestStatement(id, staff.id),
      Boolean(download),
    );
  }

  @Post(':id/reject')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refuse a request and give the money back',
  })
  async reject(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectWithdrawalDto,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.reject(id, accountant.id, dto);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }
}
