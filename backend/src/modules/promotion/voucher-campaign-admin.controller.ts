import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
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
  RejectCampaignDto,
  VoucherCampaignDto,
  VoucherCampaignQueryDto,
} from './dto/promotion.dto';
import { VoucherCampaignResponse } from './promotion.mapper';
import { VoucherCampaignService } from './voucher-campaign.service';

// Voucher campaigns (accountant-voucher.md § B4 steps 1–2, A1): the admin
// creates, edits and submits; only the accountant approves the budget,
// refuses or ends one early. Both see all of them.
@ApiTags('Voucher Campaigns Admin')
@Controller('admin/voucher-campaigns')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class VoucherCampaignAdminController {
  constructor(private readonly campaigns: VoucherCampaignService) {}

  @Get()
  @ApiOperation({ summary: 'Campaigns, waiting for approval first' })
  async findAll(
    @Query() query: VoucherCampaignQueryDto,
  ): Promise<ResponseData<VoucherCampaignResponse[]>> {
    const { items, meta } = await this.campaigns.findAll(query);
    return new ResponseData<VoucherCampaignResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.findOne(id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Draft a campaign' })
  async create(
    @CurrentUser() admin: User,
    @Body() dto: VoucherCampaignDto,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.create(admin.id, dto),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Edit a draft or a refused campaign' })
  async update(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoucherCampaignDto,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.update(id, dto, admin.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':id/submit')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send it to the accountant for approval' })
  async submit(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.submit(id, admin.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':id/approve')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve its budget against the free part of the fund',
  })
  async approve(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.approve(id, accountant.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':id/reject')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refuse it, with a reason for the admin' })
  async reject(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectCampaignDto,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.reject(id, accountant.id, dto.reason),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post(':id/end')
  @Roles(Role.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End a running campaign early' })
  async end(
    @CurrentUser() accountant: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<VoucherCampaignResponse>> {
    return new ResponseData(
      await this.campaigns.end(id, accountant.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
