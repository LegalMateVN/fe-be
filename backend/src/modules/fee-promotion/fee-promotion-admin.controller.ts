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
  CreateFeePromotionDto,
  FeePromotionQueryDto,
} from './dto/fee-promotion.dto';
import {
  CreatedFeePromotionResponse,
  FeePromotionMemberResponse,
  FeePromotionResponse,
} from './fee-promotion.mapper';
import { FeePromotionService } from './fee-promotion.service';

// Fee programmes for lawyers (accountant-voucher.md § B8 L2): the admin
// makes and ends them; the accountant sees them, as they lower revenue.
@ApiTags('Lawyer Fee Promotions Admin')
@Controller('admin/fee-promotions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class FeePromotionAdminController {
  constructor(private readonly promotions: FeePromotionService) {}

  @Get()
  @ApiOperation({ summary: 'Programmes, running ones first' })
  async findAll(
    @Query() query: FeePromotionQueryDto,
  ): Promise<ResponseData<FeePromotionResponse[]>> {
    const { items, meta } = await this.promotions.findAll(query);
    return new ResponseData<FeePromotionResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<FeePromotionResponse>> {
    return new ResponseData(
      await this.promotions.findOne(id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get(':id/lawyers')
  @ApiOperation({ summary: 'The lawyers in it, with what each used' })
  async members(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PageOptionsDto,
  ): Promise<ResponseData<FeePromotionMemberResponse[]>> {
    const { items, meta } = await this.promotions.members(id, query);
    return new ResponseData<FeePromotionMemberResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Make a programme (not editable afterwards)' })
  async create(
    @CurrentUser() admin: User,
    @Body() dto: CreateFeePromotionDto,
  ): Promise<ResponseData<CreatedFeePromotionResponse>> {
    return new ResponseData(
      await this.promotions.create(admin.id, dto),
      HttpStatus.CREATED,
      HttpMessage.OK,
    );
  }

  @Post(':id/end')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End it now, or call it off before it starts' })
  async end(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<FeePromotionResponse>> {
    return new ResponseData(
      await this.promotions.end(id, admin.id),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
