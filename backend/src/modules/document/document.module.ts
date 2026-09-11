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
})
export class DocumentModule {}
