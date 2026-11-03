import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import {
  PlatformSettingsService,
  PublicPlatformRules,
} from './platform-settings.service';

// Public: the same numbers the screens already show (cancel deadline,
// refunds, fee, limits), in one place for the AI's usage guide.
@ApiTags('Platform Settings')
@Controller('platform-settings')
export class PlatformSettingsController {
  constructor(
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get the business rules users and lawyers are told about',
  })
  async getPublicRules(): Promise<ResponseData<PublicPlatformRules>> {
    const rules = await this.platformSettingsService.getPublicRules();
    return new ResponseData(rules, HttpStatus.OK, HttpMessage.OK);
  }
}
