import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProviderAdminController } from './gemini-provider-admin.controller';
import { GeminiProviderService } from './gemini-provider.service';

@Module({
  imports: [TypeOrmModule.forFeature([GeminiProviderSetting])],
  controllers: [GeminiProviderAdminController],
  providers: [GeminiProviderService],
  exports: [GeminiProviderService],
})
export class GeminiProviderModule {}
