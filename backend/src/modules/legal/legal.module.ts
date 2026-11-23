import { Module } from '@nestjs/common';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { LegalController } from './legal.controller';
import { LegalService } from './legal.service';

@Module({
  imports: [PlatformSettingsModule],
  controllers: [LegalController],
  providers: [LegalService],
})
export class LegalModule {}
