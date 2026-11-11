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
  CreateTopupDto,
  MAX_TOPUP_AMOUNT,
  MIN_TOPUP_AMOUNT,
} from './dto/topup.dto';
import { TopupOrderResponse, TopupProviderOption } from './topup.mapper';
import { TopupService } from './topup.service';

// Topping up the signed-in user's or lawyer's own wallet.
@ApiTags('Wallet Top-up')
@Controller('wallets/me/topups')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class TopupController {
  constructor(private readonly topupService: TopupService) {}

  // Declared before GET :orderCode, which would otherwise catch it.
  @Get('options')
  @ApiOperation({
    summary: 'Get the available gateways and the amount limits',
  })
  getOptions(): ResponseData<{
    providers: TopupProviderOption[];
    minAmount: number;
    maxAmount: number;
  }> {
    return new ResponseData(
      {
        providers: this.topupService.getProviders(),
        minAmount: MIN_TOPUP_AMOUNT,
        maxAmount: MAX_TOPUP_AMOUNT,
      },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Start a top-up',
    description:
      'Creates the order and the payment link; send the user to checkoutUrl. The gateway brings them back to /wallet/topups/:orderCode, or with client=app to the mobile app (APP_TOPUP_RETURN_URL/:orderCode).',
  })
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateTopupDto,
  ): Promise<ResponseData<TopupOrderResponse>> {
    const order = await this.topupService.create(user.id, dto);
    return new ResponseData(order, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Get()
  @ApiOperation({ summary: 'Get my top-up orders (newest first)' })
  async findAll(
    @CurrentUser() user: User,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<TopupOrderResponse[]>> {
    const { items, meta } = await this.topupService.findAllForUser(
      user.id,
      query,
    );
    return new ResponseData<TopupOrderResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post(':orderCode/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel one of my pending top-up orders',
    description:
      'Checked with the gateway first: an order already paid stays paid. Cancelling an order that is no longer pending changes nothing.',
  })
  async cancel(
    @CurrentUser() user: User,
    @Param('orderCode', ParseIntPipe) orderCode: number,
  ): Promise<ResponseData<TopupOrderResponse>> {
    const order = await this.topupService.cancelForUser(user.id, orderCode);
    return new ResponseData(order, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':orderCode')
  @ApiOperation({
    summary: 'Get one of my top-up orders',
    description:
      'A pending order is first checked with the gateway, so polling this confirms a payment even when the webhook never arrives.',
  })
  async findOne(
    @CurrentUser() user: User,
    @Param('orderCode', ParseIntPipe) orderCode: number,
  ): Promise<ResponseData<TopupOrderResponse>> {
    const order = await this.topupService.findOneForUser(user.id, orderCode);
    return new ResponseData(order, HttpStatus.OK, HttpMessage.OK);
  }
}
