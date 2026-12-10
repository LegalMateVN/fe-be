import {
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
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { QueryAdminInvoicesDto } from './dto/query-admin-invoices.dto';
import { AdminInvoice, AdminInvoiceSummary } from './invoice.mapper';
import { InvoiceService } from './invoice.service';

// Every invoice the platform issued, for the admin (phase2-data-model.md
// §3.4). Read-only but for resending one by email: an invoice is cancelled
// or replaced only by deciding a dispute (/admin/reports).
@ApiTags('Invoice Admin')
@Controller('admin/invoices')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class InvoiceAdminController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Get()
  @ApiOperation({
    summary:
      'All invoices, newest first; filter by status, issue date, buyer, number or lookup code',
  })
  async findAll(
    @Query() query: QueryAdminInvoicesDto,
  ): Promise<ResponseData<AdminInvoice[]>> {
    const { items, meta } = await this.invoiceService.findAllForAdmin(query);
    return new ResponseData<AdminInvoice[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get('summary')
  @ApiOperation({
    summary:
      'What the invoices matching the same filters add up to (issued ones only)',
  })
  async summary(
    @Query() query: QueryAdminInvoicesDto,
  ): Promise<ResponseData<AdminInvoiceSummary>> {
    const summary = await this.invoiceService.summaryForAdmin(query);
    return new ResponseData(summary, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/resend-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Email an issued invoice to its buyer again, now',
  })
  async resendEmail(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    await this.invoiceService.resendEmail(id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }
}
