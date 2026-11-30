import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GeminiThinkingLevel } from '../enums/gemini-thinking-level.enum';
import { ResponseStyle } from '../enums/response-style.enum';

// Full admin CRUD over the number of levels + token thresholds — NO
// LONGER fixed at exactly 3 levels low/medium/high like the original
// version. `key` is now just an internal slug (for distinguishing/
// logging), both the UI and the AI service rely on `id`, assuming no
// particular key exists (see ChatMessage.thinkingLevelId).
@Entity('ThinkingLevels')
export class ThinkingLevel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  key: string;

  @Column()
  labelVi: string;

  @Column()
  labelEn: string;

  // Maps directly to Gemini's max_output_tokens — the ONLY SAFE TOTAL cap
  // for one turn (thinking_config is always AUTOMATIC, thinking_budget=-1,
  // no separate thinking cap enforced anymore — really benchmarked: a hard
  // cap is more likely to get the model's thinking cut off mid-way than
  // automatic + a generous enough cap here). The benchmarked safe minimum
  // floor: 4096 — lower risks truncating the answer on a hard question.
  // See GenerationService.generate_answer on the AI service side.
  @Column({ type: 'int' })
  maxOutputTokens: number;

  // TARGET word count for the answer — used to build the length-guidance
  // sentence in the system prompt (see
  // GenerationService._build_length_guidance on the AI service side),
  // INDEPENDENT of maxOutputTokens (no longer derived through tokens since
  // thinking no longer has a specific cap to subtract from). Really
  // benchmarked: only a SPECIFIC word-count instruction reliably controls
  // the final answer's length (a qualitative instruction like "be brief"
  // isn't reliable).
  @Column({ type: 'int' })
  targetWords: number;

  // Answer style — a FIXED ENUM (not free text like the old
  // promptGuidance, avoiding the prompt-injection risk of an
  // admin-authored field) — ALWAYS appended by the AI service ON TOP OF
  // the automatic length guidance, never replacing it. See ResponseStyle +
  // GenerationService.STYLE_PROMPT_FRAGMENTS.
  @Column({ type: 'enum', enum: ResponseStyle, default: ResponseStyle.NEUTRAL })
  styleKey: ResponseStyle;

  // How much Gemini thinks before answering — its own levels, see
  // GeminiThinkingLevel. Null = automatic (the model decides).
  @Column({
    type: 'enum',
    enum: GeminiThinkingLevel,
    nullable: true,
    default: null,
  })
  geminiThinkingLevel: GeminiThinkingLevel | null;

  // Display order in the composer's picker — not derived from
  // maxOutputTokens since the admin may want an order different from the
  // token values.
  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  // Used when the client doesn't send thinkingLevelId, or the id sent is
  // invalid/disabled — ONLY exactly one row is true at any time, enforced
  // in ThinkingLevelService.setDefault(), not a DB constraint.
  @Column({ default: false })
  isDefault: boolean;

  // Soft-disable: hidden from the picker (findAllActive) but kept around
  // so old messages referencing thinkingLevelId don't lose their linked
  // data.
  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
