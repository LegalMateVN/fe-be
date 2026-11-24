import { Controller, Get, HttpStatus, Param, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { PublicInvoiceResponse } from './invoice.mapper';
import { InvoiceService } from './invoice.service';

// Public: the lookup code printed on the invoice (and in its QR code) is
// what lets anyone holding it — the buyer, their accountant — check it and
// download it, without an account. The client's consultation page links
// here too (its `invoices` carry the codes).
@ApiTags('Invoices')
@Controller('invoices/lookup')
export class InvoiceLookupController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Get(':code')
  @ApiOperation({ summary: 'Look an invoice up by its lookup code' })
  async lookUp(
    @Param('code') code: string,
  ): Promise<ResponseData<PublicInvoiceResponse>> {
    const invoice = await this.invoiceService.lookUp(code);
    return new ResponseData(invoice, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':code/pdf')
  @ApiOperation({
    summary: 'The invoice as a PDF, by its lookup code',
    description:
      'Inline, so a browser or the app viewer shows it; add ?download=1 to save it instead.',
  })
  async pdf(
    @Param('code') code: string,
    @Query('download') download: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, fileName } = await this.invoiceService.renderPdf(code);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${fileName}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }
}
