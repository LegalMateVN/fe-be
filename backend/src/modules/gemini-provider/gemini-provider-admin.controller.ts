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
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProvider } from './enums/gemini-provider.enum';
import { GeminiProviderService } from './gemini-provider.service';

export interface GeminiProviderSettingResponse {
  provider: GeminiProvider;
  aiStudioModelId: number;
  // Resolved model NAME (not just the id) so the FE can display it
  // without a second lookup — see GeminiProviderSetting.aiStudioModel
  // (the loaded relation), populated by GeminiProviderService.getSetting().
  aiStudioModel: string;
  vertexAiModelId: number;
  vertexAiModel: string;
}

function toResponse(
  setting: GeminiProviderSetting,
): GeminiProviderSettingResponse {
  return {
    provider: setting.provider,
    aiStudioModelId: setting.aiStudioModelId,
    aiStudioModel: setting.aiStudioModel.name,
    vertexAiModelId: setting.vertexAiModelId,
    vertexAiModel: setting.vertexAiModel.name,
  };
}

// Configures the Gemini calling channel (AI Studio API key vs Vertex
// AI/GCP credit) + the answer model SEPARATELY per channel, for the WHOLE
// system — an Admin concern, deciding where billing goes and which model
// answers, not a per-user preference (see GeminiProviderSetting).
@ApiTags('Gemini Provider Admin')
@Controller('admin/gemini-provider')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class GeminiProviderAdminController {
  constructor(private readonly geminiProviderService: GeminiProviderService) {}

  @Get()
  @ApiOperation({
    summary: 'Get current Gemini provider + per-provider model setting',
  })
  async getCurrent(): Promise<ResponseData<GeminiProviderSettingResponse>> {
    const setting = await this.geminiProviderService.getSetting();
    return new ResponseData<GeminiProviderSettingResponse>(
      toResponse(setting),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Patch()
  @ApiOperation({ summary: 'Update Gemini provider and/or per-provider model' })
  async update(
    @Body() dto: UpdateGeminiProviderSettingDto,
  ): Promise<ResponseData<GeminiProviderSettingResponse>> {
    const setting = await this.geminiProviderService.update(dto);
    return new ResponseData<GeminiProviderSettingResponse>(
      toResponse(setting),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
