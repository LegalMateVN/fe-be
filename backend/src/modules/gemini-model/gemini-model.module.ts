import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeminiModel } from './entities/gemini-model.entity';
import { GeminiModelAdminController } from './gemini-model-admin.controller';
import { GeminiModelService } from './gemini-model.service';

@Module({
  imports: [TypeOrmModule.forFeature([GeminiModel])],
  controllers: [GeminiModelAdminController],
  providers: [GeminiModelService],
})
export class GeminiModelModule {}
