import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { throttleLimit } from 'src/guards/throttler.guard';
import { User } from '../user/entities/user.entity';
import { ClaimVoucherDto, MyVoucherQueryDto } from './dto/user-voucher.dto';
import { MyVoucherResponse } from './user-voucher.mapper';
import { UserVoucherService } from './user-voucher.service';

// Typing codes in is the one way to look for a campaign's code by
// guessing, so it is held to a person's pace.
const CLAIM_THROTTLE = {
  default: {
    ttl: 60_000,
    limit: throttleLimit('VOUCHER_CODE_THROTTLE_LIMIT', 10),
  },
};

// The client's "Ví voucher" (accountant-voucher.md § B4 step 3, B7).
// Clients only: a lawyer can't hire a lawyer, so has no use for one (§ B6).
@ApiTags('Vouchers')
@Controller('vouchers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@ApiBearerAuth()
export class VoucherController {
  constructor(private readonly vouchers: UserVoucherService) {}

  @Get()
  @ApiOperation({ summary: 'My vouchers: usable, used or expired' })
  async findMine(
    @CurrentUser() user: User,
    @Query() query: MyVoucherQueryDto,
  ): Promise<ResponseData<MyVoucherResponse[]>> {
    const { items, meta } = await this.vouchers.findMine(user.id, query);
    return new ResponseData<MyVoucherResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post('claim')
  @Throttle(CLAIM_THROTTLE)
  @ApiOperation({ summary: "Add a running campaign's voucher by its code" })
  async claim(
    @CurrentUser() user: User,
    @Body() dto: ClaimVoucherDto,
  ): Promise<ResponseData<MyVoucherResponse>> {
    return new ResponseData(
      await this.vouchers.claim(user.id, dto.code),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }
}
