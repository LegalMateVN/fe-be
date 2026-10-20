import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PageOptionsDto } from 'src/common/pagination';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { WalletSummary, WalletTransactionResponse } from './wallet.mapper';
import { WalletService } from './wallet.service';

// The signed-in user's own wallet. Admins have none.
@ApiTags('Wallet')
@Controller('wallets/me')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Get my wallet balances' })
  async getSummary(
    @CurrentUser() user: User,
  ): Promise<ResponseData<WalletSummary>> {
    const summary = await this.walletService.getSummary(user.id);
    return new ResponseData(summary, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Get my wallet history (newest first)' })
  async getTransactions(
    @CurrentUser() user: User,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<WalletTransactionResponse[]>> {
    const { items, meta } = await this.walletService.getTransactions(
      user.id,
      query,
    );
    return new ResponseData<WalletTransactionResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }
}
