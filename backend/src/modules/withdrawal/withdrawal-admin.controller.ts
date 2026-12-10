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
import {
  PayWithdrawalDto,
  RejectWithdrawalDto,
  WithdrawalQueryDto,
} from './dto/withdrawal.dto';
import { AdminWithdrawalResponse } from './withdrawal.mapper';
import { WithdrawalService } from './withdrawal.service';

// The payout queue. The admin decides either way; the transfer itself is
// made by hand and recorded here, or handed to PayOS (§3.3, "Chi hộ tự
// động").
@ApiTags('Withdrawals Admin')
@Controller('admin/withdrawals')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class WithdrawalAdminController {
  constructor(private readonly withdrawalService: WithdrawalService) {}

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
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark a request as paid',
    description:
      'Do this only after the bank transfer went through; the money leaves ESCROW for good.',
  })
  async pay(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayWithdrawalDto,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.pay(id, admin.id, dto);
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
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send the transfer to PayOS',
    description:
      'The money stays in ESCROW until PayOS reports the transfer arrived; a request whose payout failed comes back to the queue with the reason.',
  })
  async payout(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.sendPayout(id, admin.id);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refuse a request and give the money back',
  })
  async reject(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectWithdrawalDto,
  ): Promise<ResponseData<AdminWithdrawalResponse>> {
    const request = await this.withdrawalService.reject(id, admin.id, dto);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }
}
