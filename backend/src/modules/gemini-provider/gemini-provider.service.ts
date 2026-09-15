import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProvider } from './enums/gemini-provider.enum';

// A fixed id = always exactly one system-wide configuration row, not a
// list of multiple presets like ThinkingLevel.
const SETTING_ID = 1;
const DEFAULT_MODEL = 'gemini-3.8-flash';

// The provider + model ACTUALLY applied to the next request — the model
// is picked according to whichever provider is currently active
// (aiStudioModel or vertexAiModel), not both.
export interface ResolvedGeminiConfig {
  provider: GeminiProvider;
  model: string;
}

export interface UpdateGeminiProviderSettingInput {
  provider?: GeminiProvider;
  aiStudioModel?: string;
  vertexAiModel?: string;
}

@Injectable()
export class GeminiProviderService {
  constructor(
    @InjectRepository(GeminiProviderSetting)
    private readonly repository: Repository<GeminiProviderSetting>,
  ) {}

  // Reads the WHOLE setting (currently chosen provider + each of the 2
  // providers' own model) — used by the admin page to show/edit both
  // cards at once. Doesn't write to the DB on its own if no row exists
  // yet (avoids a side effect on a GET call) — returns a safe default
  // value, the real row gets created on the first update() call.
  async getSetting(): Promise<GeminiProviderSetting> {
    const setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (setting) return setting;
    return this.repository.create({
      id: SETTING_ID,
      provider: GeminiProvider.AI_STUDIO,
      aiStudioModel: DEFAULT_MODEL,
      vertexAiModel: DEFAULT_MODEL,
    });
  }

  // The single source of truth for "which provider + model applies to
  // this request" — used by ChatMessagesService before calling the AI
  // service. Reads live from the DB on every call (no caching), so an
  // admin changing the provider OR model on the management page takes
  // effect immediately for the next question, with no need to
  // redeploy/restart the AI service.
  async getCurrentConfig(): Promise<ResolvedGeminiConfig> {
    const setting = await this.getSetting();
    const model =
      setting.provider === GeminiProvider.VERTEX_AI
        ? setting.vertexAiModel
        : setting.aiStudioModel;
    return { provider: setting.provider, model };
  }

  async update(
    input: UpdateGeminiProviderSettingInput,
  ): Promise<GeminiProviderSetting> {
    let setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (!setting) {
      setting = this.repository.create({ id: SETTING_ID });
    }
    if (input.provider !== undefined) setting.provider = input.provider;
    if (input.aiStudioModel !== undefined) {
      setting.aiStudioModel = input.aiStudioModel;
    }
    if (input.vertexAiModel !== undefined) {
      setting.vertexAiModel = input.vertexAiModel;
    }
    return this.repository.save(setting);
  }
}
