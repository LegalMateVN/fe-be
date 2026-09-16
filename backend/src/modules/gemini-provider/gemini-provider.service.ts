import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { GeminiModelService } from '../gemini-model/gemini-model.service';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProvider } from './enums/gemini-provider.enum';

// A fixed id = always exactly one system-wide configuration row, not a
// list of multiple presets like ThinkingLevel.
const SETTING_ID = 1;
const DEFAULT_MODEL_NAME = 'gemini-3.8-flash';

// The provider + model ACTUALLY applied to the next request — the model
// is picked according to whichever provider is currently active
// (aiStudioModel or vertexAiModel), not both.
export interface ResolvedGeminiConfig {
  provider: GeminiProvider;
  model: string;
}

export interface UpdateGeminiProviderSettingInput {
  provider?: GeminiProvider;
  aiStudioModelId?: number;
  vertexAiModelId?: number;
}

@Injectable()
export class GeminiProviderService {
  constructor(
    @InjectRepository(GeminiProviderSetting)
    private readonly repository: Repository<GeminiProviderSetting>,
    private readonly geminiModelService: GeminiModelService,
  ) {}

  // Reads the WHOLE setting (currently chosen provider + each of the 2
  // providers' own model, relations loaded so callers can read the
  // resolved model NAME via `.aiStudioModel.name`/`.vertexAiModel.name`)
  // — used by the admin page to show/edit both cards at once. Doesn't
  // write to the DB on its own if no row exists yet (avoids a side effect
  // on a GET call) — returns a safe default value, the real row gets
  // created on the first update() call.
  async getSetting(): Promise<GeminiProviderSetting> {
    const setting = await this.repository.findOne({
      where: { id: SETTING_ID },
      relations: ['aiStudioModel', 'vertexAiModel'],
    });
    if (setting) return setting;

    const defaultModel = await this.resolveDefaultModel();
    return this.repository.create({
      id: SETTING_ID,
      provider: GeminiProvider.AI_STUDIO,
      aiStudioModelId: defaultModel.id,
      aiStudioModel: defaultModel,
      vertexAiModelId: defaultModel.id,
      vertexAiModel: defaultModel,
    });
  }

  // The single source of truth for "which provider + model applies to
  // this request" — used by ChatMessagesService before calling the AI
  // service. Reads live from the DB on every call (no caching), so an
  // admin changing the provider OR model on the management page takes
  // effect immediately for the next question, with no need to
  // redeploy/restart the AI service. Resolves down to a plain model NAME
  // string — the AI service has no notion of GeminiModel row ids, it just
  // needs the literal model parameter for the Gemini SDK.
  async getCurrentConfig(): Promise<ResolvedGeminiConfig> {
    const setting = await this.getSetting();
    const model =
      setting.provider === GeminiProvider.VERTEX_AI
        ? setting.vertexAiModel.name
        : setting.aiStudioModel.name;
    return { provider: setting.provider, model };
  }

  async update(
    input: UpdateGeminiProviderSettingInput,
  ): Promise<GeminiProviderSetting> {
    let setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (!setting) {
      const defaultModel = await this.resolveDefaultModel();
      setting = this.repository.create({
        id: SETTING_ID,
        aiStudioModelId: defaultModel.id,
        vertexAiModelId: defaultModel.id,
      });
    }

    if (input.provider !== undefined) setting.provider = input.provider;
    // Deliberately does not require isActive: true here — an admin can
    // legitimately keep (or re-select) a model that was soft-disabled
    // after being assigned, see GeminiModelService.findOneOrThrow.
    if (input.aiStudioModelId !== undefined) {
      await this.geminiModelService.findOneOrThrow(input.aiStudioModelId);
      setting.aiStudioModelId = input.aiStudioModelId;
    }
    if (input.vertexAiModelId !== undefined) {
      await this.geminiModelService.findOneOrThrow(input.vertexAiModelId);
      setting.vertexAiModelId = input.vertexAiModelId;
    }

    await this.repository.save(setting);
    return this.getSetting();
  }

  // Picks a sensible default GeminiModel row for the very first time the
  // setting is created (in practice this almost never runs — real
  // deployments already have a GeminiProviderSettings row from earlier
  // migrations — but getSetting()/update() both need SOME valid FK to
  // start from). Prefers the historical default name; if that's been
  // renamed/removed, falls back to whatever model sorts first.
  private async resolveDefaultModel() {
    const models = await this.geminiModelService.findAll();
    const byDefaultName = models.find((m) => m.name === DEFAULT_MODEL_NAME);
    if (byDefaultName) return byDefaultName;
    if (models[0]) return models[0];
    throw new NotFoundException(t('geminiModel.notFound'));
  }
}
