import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { UpdateGeminiProviderSettingDto } from './dto/update-gemini-provider-setting.dto';
import { GeminiProvider } from './enums/gemini-provider.enum';
import { GeminiProviderService } from './gemini-provider.service';

export interface GeminiProviderSettingResponse {
  provider: GeminiProvider;
}

// Cấu hình kênh gọi Gemini (AI Studio API key vs Vertex AI/GCP credit) cho
// TOÀN hệ thống — nghiệp vụ Admin, quyết định billing đi đâu, không phải sở
// thích từng user (xem GeminiProviderSetting).
@ApiTags('Gemini Provider Admin')
@Controller('admin/gemini-provider')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class GeminiProviderAdminController {
  constructor(private readonly geminiProviderService: GeminiProviderService) {}

  @Get()
  @ApiOperation({ summary: 'Get current Gemini provider setting' })
  async getCurrent(): Promise<ResponseData<GeminiProviderSettingResponse>> {
    const provider = await this.geminiProviderService.getCurrent();
    return new ResponseData<GeminiProviderSettingResponse>(
      { provider },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Patch()
  @ApiOperation({ summary: 'Update Gemini provider setting' })
  async update(
    @Body() dto: UpdateGeminiProviderSettingDto,
  ): Promise<ResponseData<GeminiProviderSettingResponse>> {
    const setting = await this.geminiProviderService.update(dto.provider);
    return new ResponseData<GeminiProviderSettingResponse>(
      { provider: setting.provider },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
