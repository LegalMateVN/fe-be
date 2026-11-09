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
import { PageOptionsDto } from 'src/common/pagination';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import {
  ConfirmWithdrawalDto,
  CreateWithdrawalDto,
} from './dto/withdrawal.dto';
import {
  IssuedWithdrawalCode,
  WithdrawalCodeService,
} from './withdrawal-code.service';
import { WithdrawalOptions, WithdrawalResponse } from './withdrawal.mapper';
import { WithdrawalService } from './withdrawal.service';

// Paying the signed-in user's or lawyer's own wallet out to their bank.
@ApiTags('Withdrawals')
@Controller('wallets/me/withdrawals')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class WithdrawalController {
  constructor(
    private readonly withdrawalService: WithdrawalService,
    private readonly withdrawalCodeService: WithdrawalCodeService,
  ) {}

  // Declared before GET :id, which would otherwise catch it.
  @Get('options')
  @ApiOperation({
    summary: 'Get the withdrawal limits and what is left for today',
  })
  async getOptions(
    @CurrentUser() user: User,
  ): Promise<ResponseData<WithdrawalOptions>> {
    const options = await this.withdrawalService.getOptions(user.id);
    return new ResponseData(options, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Email a code that approves this withdrawal',
    description:
      'Checks the request as POST /wallets/me/withdrawals would (account, limits, balance) without moving money, then mails a 6-digit code valid for 10 minutes, for this account and amount only. One code a minute; a new one retires the previous.',
  })
  async sendCode(
    @CurrentUser() user: User,
    @Body() dto: CreateWithdrawalDto,
  ): Promise<ResponseData<IssuedWithdrawalCode>> {
    const issued = await this.withdrawalCodeService.issue(user.id, dto);
    return new ResponseData(issued, HttpStatus.OK, 'withdrawal.codeSent');
  }

  @Post()
  @ApiOperation({
    summary: 'Ask to be paid out',
    description:
      'Needs the code mailed by POST /wallets/me/withdrawals/code for the same account and amount (5 tries). The money leaves the balance into ESCROW right away and comes back if the request is rejected or cancelled.',
  })
  async create(
    @CurrentUser() user: User,
    @Body() dto: ConfirmWithdrawalDto,
  ): Promise<ResponseData<WithdrawalResponse>> {
    const request = await this.withdrawalCodeService.confirm(user.id, dto);
    return new ResponseData(request, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Get()
  @ApiOperation({ summary: 'Get my withdrawal requests (newest first)' })
  async findAll(
    @CurrentUser() user: User,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<WithdrawalResponse[]>> {
    const { items, meta } = await this.withdrawalService.findAllForUser(
      user.id,
      query,
    );
    return new ResponseData<WithdrawalResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel one of my withdrawal requests',
    description: 'Only while it is still waiting for an admin.',
  })
  async cancel(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<WithdrawalResponse>> {
    const request = await this.withdrawalService.cancel(user.id, id);
    return new ResponseData(request, HttpStatus.OK, HttpMessage.OK);
  }
}
