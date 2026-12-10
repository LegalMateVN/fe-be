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
import { ManualFundingDto, PromotionAmountDto } from './dto/promotion.dto';
import { PromotionFundService } from './promotion-fund.service';
import {
  PromotionFundingResponse,
  PromotionFundSummary,
  PromotionLedgerEntry,
} from './promotion.mapper';

// The promotion fund (accountant-voucher.md § B2, B7 "Quỹ khuyến mãi"). The
// accountant puts money in and moves it back to revenue; the admin only
// looks.
@ApiTags('Promotion Fund Admin')
@Controller('admin/promotion-fund')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class PromotionFundAdminController {
  constructor(private readonly fund: PromotionFundService) {}

  @Get()
  @ApiOperation({
    summary: 'Balance, promised to running campaigns, free, totals',
  })
  async summary(): Promise<ResponseData<PromotionFundSummary>> {
    return new ResponseData(
      await this.fund.getSummary(),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get('transactions')
  @ApiOperation({ summary: "The fund's ledger, newest first" })
  async ledger(
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<PromotionLedgerEntry[]>> {
    const { items, meta } = await this.fund.findLedger(query);
    return new ResponseData<PromotionLedgerEntry[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get('fundings')
  @ApiOperation({ summary: 'Money put into the fund, newest first' })
  async fundings(
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<PromotionFundingResponse[]>> {
    const { items, meta } = await this.fund.findFundings(query);
    return new ResponseData<PromotionFundingResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get('fundings/payos/:orderCode')
  @ApiOperation({
    summary: 'A PayOS funding, asked of PayOS first while it is pending',
  })
  async funding(
    @Param('orderCode', ParseIntPipe) orderCode: number,
  ): Promise<ResponseData<PromotionFundingResponse>> {
    return new ResponseData(
      await this.fund.findFunding(orderCode),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post('fundings/payos')
  @Roles(Role.ACCOUNTANT)
  @ApiOperation({
    summary: 'A PayOS QR code to pay into the fund',
    description:
      'The fund is credited only once PayOS confirms the payment (webhook, result page or the 5-minute reconcile).',
  })
  async fundThroughPayos(
    @CurrentUser() accountant: User,
    @Body() dto: PromotionAmountDto,
  ): Promise<ResponseData<PromotionFundingResponse>> {
    return new ResponseData(
      await this.fund.fundThroughPayos(accountant.id, dto),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }

  @Post('fundings/payos/:orderCode/cancel')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Give up on a PayOS funding not paid yet' })
  async cancelPayos(
    @CurrentUser() accountant: User,
    @Param('orderCode', ParseIntPipe) orderCode: number,
  ): Promise<ResponseData<PromotionFundingResponse>> {
    return new ResponseData(
      await this.fund.cancelPayosFunding(orderCode, accountant.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post('fundings/manual')
  @Roles(Role.ACCOUNTANT)
  @ApiOperation({
    summary: 'Record a transfer already made to the company account',
  })
  async recordManual(
    @CurrentUser() accountant: User,
    @Body() dto: ManualFundingDto,
  ): Promise<ResponseData<PromotionFundingResponse>> {
    return new ResponseData(
      await this.fund.recordManualFunding(accountant.id, dto),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }

  @Post('fundings/revenue')
  @Roles(Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Move fees already earned into the fund' })
  async fromRevenue(
    @CurrentUser() accountant: User,
    @Body() dto: PromotionAmountDto,
  ): Promise<ResponseData<PromotionFundingResponse>> {
    return new ResponseData(
      await this.fund.fundFromRevenue(accountant.id, dto),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }

  @Post('return-to-revenue')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Move money no campaign was promised back to revenue',
  })
  async returnToRevenue(
    @CurrentUser() accountant: User,
    @Body() dto: PromotionAmountDto,
  ): Promise<ResponseData<PromotionFundSummary>> {
    return new ResponseData(
      await this.fund.returnToRevenue(accountant.id, dto),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
