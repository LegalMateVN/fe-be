import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module';
import { Invoice } from './entities/invoice.entity';
import { InvoiceAdminController } from './invoice-admin.controller';
import { InvoiceLookupController } from './invoice.controller';
import { InvoiceService } from './invoice.service';

// Exports InvoiceService to the consultation flow (issue on completion, the
// client's consultation page) and to reports (a dispute refund cancels or
// replaces the invoice).
@Module({
  imports: [TypeOrmModule.forFeature([Invoice]), MailModule],
  controllers: [InvoiceLookupController, InvoiceAdminController],
  providers: [InvoiceService],
  exports: [InvoiceService],
})
export class InvoiceModule {}
