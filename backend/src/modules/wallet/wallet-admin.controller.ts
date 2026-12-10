import {
  Body,
  Controller,
  Get,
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
import { CreateWalletAdjustmentDto } from './dto/wallet.dto';
import { WalletSummary, WalletTransactionResponse } from './wallet.mapper';
import { WalletService } from './wallet.service';

@ApiTags('Wallet Admin')
@Controller('admin/wallets/users/:userId')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class WalletAdminController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @ApiOperation({ summary: "Get a user's wallet balances" })
  async getSummary(
    @Param('userId', ParseIntPipe) userId: number,
  ): Promise<ResponseData<WalletSummary>> {
    const summary = await this.walletService.getSummaryForAdmin(userId);
    return new ResponseData(summary, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('transactions')
  @ApiOperation({ summary: "Get a user's wallet history (newest first)" })
  async getTransactions(
    @Param('userId', ParseIntPipe) userId: number,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<WalletTransactionResponse[]>> {
    await this.walletService.getSummaryForAdmin(userId);
    const { items, meta } = await this.walletService.getTransactions(
      userId,
      query,
    );
    return new ResponseData<WalletTransactionResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post('adjustments')
  @ApiOperation({
    summary: "Credit or debit a user's available balance by hand",
    description:
      'For demos before top-ups exist and for corrections. The note is shown to the user.',
  })
  async adjust(
    @CurrentUser() admin: User,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: CreateWalletAdjustmentDto,
  ): Promise<ResponseData<WalletSummary>> {
    const summary = await this.walletService.adjust(userId, admin.id, dto);
    return new ResponseData(
      summary,
      HttpStatus.CREATED,
      'wallet.adjustSuccess',
    );
  }
}
