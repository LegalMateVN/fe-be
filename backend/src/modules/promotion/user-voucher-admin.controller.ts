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
  CampaignVoucherQueryDto,
  GrantVouchersDto,
} from './dto/user-voucher.dto';
import {
  CampaignVoucherResponse,
  GrantVouchersResult,
} from './user-voucher.mapper';
import { UserVoucherService } from './user-voucher.service';

// A campaign's vouchers in clients' hands (accountant-voucher.md § B4 step
// 3, B7): the admin hands them out; both the admin and the accountant see
// who holds one.
@ApiTags('Voucher Campaigns Admin')
@Controller('admin/voucher-campaigns')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class UserVoucherAdminController {
  constructor(private readonly vouchers: UserVoucherService) {}

  @Get(':id/vouchers')
  @ApiOperation({ summary: "Who holds the campaign's voucher" })
  async findForCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: CampaignVoucherQueryDto,
  ): Promise<ResponseData<CampaignVoucherResponse[]>> {
    const { items, meta } = await this.vouchers.findForCampaign(id, query);
    return new ResponseData<CampaignVoucherResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post(':id/grant')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Hand the running campaign's voucher out" })
  async grant(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GrantVouchersDto,
  ): Promise<ResponseData<GrantVouchersResult>> {
    return new ResponseData(
      await this.vouchers.grant(admin.id, id, dto),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
