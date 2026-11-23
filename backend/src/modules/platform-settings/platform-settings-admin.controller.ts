import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { UpdatePlatformSettingDto } from './dto/update-platform-setting.dto';
import { PlatformSetting } from './entities/platform-setting.entity';
import { PlatformSettingsService } from './platform-settings.service';
import { User } from '../user/entities/user.entity';

@ApiTags('Platform Settings Admin')
@Controller('admin/platform-settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class PlatformSettingsAdminController {
  constructor(
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get platform business parameters' })
  async get(): Promise<ResponseData<PlatformSetting>> {
    const setting = await this.platformSettingsService.get();
    return new ResponseData(setting, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch()
  @ApiOperation({ summary: 'Update platform business parameters' })
  async update(
    @CurrentUser() user: User,
    @Body() dto: UpdatePlatformSettingDto,
  ): Promise<ResponseData<PlatformSetting>> {
    const setting = await this.platformSettingsService.update(dto, user.id);
    return new ResponseData(setting, HttpStatus.OK, HttpMessage.OK);
  }
}
