import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { GeminiProviderModule } from '../gemini-provider/gemini-provider.module';
import { MinioModule } from '../minio/minio.module';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentController } from './document.controller';
import { DocumentPublicController } from './document-public.controller';
import { DocumentService } from './document.service';
import { LegalTopicController } from './legal-topic.controller';
import { LegalTopicService } from './legal-topic.service';
import { Document } from './entities/document.entity';
import { DocumentRelation } from './entities/document-relation.entity';
import { DocumentRelationService } from './document-relation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Document, DocumentRelation]),
    MinioModule,
    AiModule,
    GeminiProviderModule,
  ],
  controllers: [
    DocumentController,
    DocumentPublicController,
    LegalTopicController,
  ],
  providers: [
    DocumentService,
    DocumentConversionService,
    DocumentRelationService,
    LegalTopicService,
  ],
  // DocumentConversionService (LibreOffice) is reused by
  // ChatAttachmentService to preview DOCX chat attachments through the
  // same stable PDF pipeline, instead of docx-preview (renders its own
  // HTML, much lower quality — see the font-fixing history in the
  // Dockerfile).
  exports: [DocumentConversionService],
})
export class DocumentModule {}
