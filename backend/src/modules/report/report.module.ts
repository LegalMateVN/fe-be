import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import { Consultation } from '../consultation/entities/consultation.entity';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationModule } from '../notification/notification.module';
import { WalletModule } from '../wallet/wallet.module';
import { InvoiceModule } from '../invoice/invoice.module';
import { Report } from './entities/report.entity';
import { ReportAdminController } from './report-admin.controller';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';

// Works on consultations through their entities rather than
// ConsultationModule, which imports this one to show a consultation's
// reports.
@Module({
  imports: [
    TypeOrmModule.forFeature([Report, Consultation, ConsultationEvent]),
    WalletModule,
    InvoiceModule,
    NotificationModule,
    AuditLogModule,
  ],
  controllers: [ReportController, ReportAdminController],
  providers: [ReportService],
  exports: [ReportService],
})
export class ReportModule {}
