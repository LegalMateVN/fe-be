import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { MinioModule } from '../minio/minio.module';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentController } from './document.controller';
import { DocumentPublicController } from './document-public.controller';
import { DocumentService } from './document.service';
import { Document } from './entities/document.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Document]), MinioModule, AiModule],
  controllers: [DocumentController, DocumentPublicController],
  providers: [DocumentService, DocumentConversionService],
  // DocumentConversionService (LibreOffice) tái dùng ở ChatAttachmentService
  // để xem trước DOCX đính kèm chat qua cùng pipeline PDF ổn định, thay vì
  // docx-preview (tự vẽ HTML, chất lượng kém hơn nhiều — xem lịch sử sửa
  // font ở Dockerfile).
  exports: [DocumentConversionService],
})
export class DocumentModule {}
