import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { BankAccountService } from './bank-account.service';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import { BankAccountResponse } from './withdrawal.mapper';

// The signed-in user's or lawyer's own bank accounts, used to be paid out.
@ApiTags('Bank Accounts')
@Controller('bank-accounts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class BankAccountController {
  constructor(private readonly bankAccountService: BankAccountService) {}

  @Get()
  @ApiOperation({ summary: 'Get my bank accounts (the default one first)' })
  async findAll(
    @CurrentUser() user: User,
  ): Promise<ResponseData<BankAccountResponse[]>> {
    const accounts = await this.bankAccountService.findAllForUser(user.id);
    return new ResponseData<BankAccountResponse[]>(
      accounts,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post()
  @ApiOperation({ summary: 'Save a bank account' })
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateBankAccountDto,
  ): Promise<ResponseData<BankAccountResponse>> {
    const account = await this.bankAccountService.create(user.id, dto);
    return new ResponseData(account, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit one of my bank accounts, or make it the default',
  })
  async update(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBankAccountDto,
  ): Promise<ResponseData<BankAccountResponse>> {
    const account = await this.bankAccountService.update(user.id, id, dto);
    return new ResponseData(account, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Remove one of my bank accounts',
    description:
      'Refused while a withdrawal to it is still waiting for an admin. Past requests keep the details they were made with.',
  })
  async remove(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    await this.bankAccountService.remove(user.id, id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }
}
