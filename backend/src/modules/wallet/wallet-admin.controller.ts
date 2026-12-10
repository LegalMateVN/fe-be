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
import {
  CreateWalletAdjustmentDto,
  WalletOwnerQueryDto,
} from './dto/wallet.dto';
import {
  WalletOwnerResponse,
  WalletSummary,
  WalletTransactionResponse,
} from './wallet.mapper';
import { WalletService } from './wallet.service';

// A user's wallet seen from /admin. Both admin and accountant can look;
// only the accountant moves money by hand.
@ApiTags('Wallet Admin')
@Controller('admin/wallets/users/:userId')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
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
  @Roles(Role.ACCOUNTANT)
  @ApiOperation({
    summary: "Credit or debit a user's available balance by hand",
    description:
      'For demos before top-ups exist and for corrections. The note is shown to the user.',
  })
  async adjust(
    @CurrentUser() accountant: User,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: CreateWalletAdjustmentDto,
  ): Promise<ResponseData<WalletSummary>> {
    const summary = await this.walletService.adjust(userId, accountant.id, dto);
    return new ResponseData(
      summary,
      HttpStatus.CREATED,
      'wallet.adjustSuccess',
    );
  }
}

// The accountant's way to the wallet to adjust: the finance page has no user
// list, so it looks the account up by name or email.
@ApiTags('Wallet Admin')
@Controller('admin/wallets/owners')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ACCOUNTANT)
@ApiBearerAuth()
export class WalletOwnerAdminController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @ApiOperation({
    summary: 'Find clients and lawyers by name or email (at most 10)',
  })
  async search(
    @Query() query: WalletOwnerQueryDto,
  ): Promise<ResponseData<WalletOwnerResponse[]>> {
    const owners = await this.walletService.searchOwners(query.search);
    return new ResponseData<WalletOwnerResponse[]>(
      owners,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
