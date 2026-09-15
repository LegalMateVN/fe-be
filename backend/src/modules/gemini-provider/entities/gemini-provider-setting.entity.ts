import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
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

  // Name of the Gemini model actually used to answer (e.g.
  // "gemini-2.5-flash", "gemini-3.8-flash") — stored SEPARATELY per
  // provider (not one shared column) since the admin may want a different
  // model depending on the billing channel (e.g. a cheaper model for AI
  // Studio, a stronger model for Vertex AI while GCP credit is
  // available). Only the model of the CURRENTLY SELECTED provider (the
  // `provider` column above) is actually sent to the AI service — see
  // GeminiProviderService.getCurrent(). Free text (not an enum) since
  // Google releases new models continuously, impossible to enumerate
  // upfront — minimally validated at the DTO level, not a prompt-injection
  // risk (this is a model parameter for the SDK, it never lands in the
  // prompt content).
  @Column({ default: 'gemini-3.8-flash' })
  aiStudioModel: string;

  @Column({ default: 'gemini-3.8-flash' })
  vertexAiModel: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
