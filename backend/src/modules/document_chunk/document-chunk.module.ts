import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentChunk } from './entities/document-chunk.entity';

@Module({
  imports: [TypeOrmModule.forFeature([DocumentChunk])],
  exports: [TypeOrmModule],
})
export class DocumentChunkModule {}
