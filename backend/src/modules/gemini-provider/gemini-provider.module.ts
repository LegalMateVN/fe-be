import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeminiModelModule } from '../gemini-model/gemini-model.module';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProviderAdminController } from './gemini-provider-admin.controller';
import { GeminiProviderService } from './gemini-provider.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([GeminiProviderSetting]),
    // aiStudioModelId/vertexAiModelId are now real FKs into GeminiModels
    // (see AddModelForeignKeysToGeminiProviderSettings) — GeminiProviderService
    // uses GeminiModelService.findOneOrThrow() to validate them before
    // saving, instead of a raw MODEL_NAME_PATTERN regex on free text.
    GeminiModelModule,
  ],
  controllers: [GeminiProviderAdminController],
  providers: [GeminiProviderService],
  exports: [GeminiProviderService],
})
export class GeminiProviderModule {}
