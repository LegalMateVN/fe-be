import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { MinioModule } from '../minio/minio.module';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentController } from './document.controller';
import { DocumentService } from './document.service';
import { Document } from './entities/document.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Document]), MinioModule, AiModule],
  controllers: [DocumentController],
  providers: [DocumentService, DocumentConversionService],
})
export class DocumentModule {}
