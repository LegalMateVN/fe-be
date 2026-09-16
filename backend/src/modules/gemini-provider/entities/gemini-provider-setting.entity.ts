import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GeminiModel } from '../../gemini-model/entities/gemini-model.entity';
import { GeminiProvider } from '../enums/gemini-provider.enum';

// A single-row table (id is always = 1, see GeminiProviderService) —
// picks the Gemini calling channel for the WHOLE system (every user,
// every conversation): "ai_studio" (billed against the AI Studio prepay
// wallet) or "vertex_ai" (billed against GCP Cloud credit, e.g. a $300
// trial). This is an admin billing/infrastructure decision, not a
// per-user preference — unlike ThinkingLevel (multiple presets, one
// chosen per message). An admin change here takes effect IMMEDIATELY for
// the next question — GeminiProviderService.getCurrent() reads live from
// the DB on every request, no caching, and the AI service doesn't cache
// the provider within its process either (build_genai_client receives the
// provider per request).
@Entity('GeminiProviderSettings')
export class GeminiProviderSetting {
  @PrimaryColumn()
  id: number;

  @Column({
    type: 'enum',
    enum: GeminiProvider,
    default: GeminiProvider.AI_STUDIO,
  })
  provider: GeminiProvider;

  // The Gemini model actually used to answer — stored SEPARATELY per
  // provider (not one shared column) since the admin may want a different
  // model depending on the billing channel (e.g. a cheaper model for AI
  // Studio, a stronger model for Vertex AI while GCP credit is
  // available). Only the model of the CURRENTLY SELECTED provider (the
  // `provider` column above) is actually sent to the AI service — see
  // GeminiProviderService.getCurrentConfig(). A real FK into GeminiModels
  // (see AddModelForeignKeysToGeminiProviderSettings migration) rather
  // than a free-text column: GeminiModelService.softDelete never removes
  // the row it points at (only flips isActive), so the reference always
  // resolves. The FK id is what gets written/read on create/update;
  // loading the `aiStudioModel`/`vertexAiModel` relation (via `relations`
  // on the repository call) is only needed when the resolved model NAME
  // is actually required (e.g. GeminiProviderService.getCurrentConfig()
  // passing it to the AI service).
  @Column()
  aiStudioModelId: number;

  @ManyToOne(() => GeminiModel)
  @JoinColumn({ name: 'aiStudioModelId' })
  aiStudioModel: GeminiModel;

  @Column()
  vertexAiModelId: number;

  @ManyToOne(() => GeminiModel)
  @JoinColumn({ name: 'vertexAiModelId' })
  vertexAiModel: GeminiModel;

  @UpdateDateColumn()
  updatedAt: Date;
}
