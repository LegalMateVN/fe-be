import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

// List of Gemini models admin can pick from the dropdown on the AI
// Management page (see GeminiProviderSetting.aiStudioModel/vertexAiModel)
// — used to be a hardcoded FE array (MODEL_OPTIONS), now a table so devs
// can add/edit/remove entries via API whenever Google ships a new model,
// without touching code + redeploying the FE. This is ONLY a suggestion
// list for the dropdown — GeminiProviderSetting still stores the model as
// free text (not an FK to this table), so removing a row here never leaves
// a dangling reference anywhere.
@Entity('GeminiModels')
export class GeminiModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  name: string;

  // Display order in the dropdown — not derived from the name, since
  // release order (2.5 < 3.5 < 3.6...) doesn't always match alphabetical
  // order.
  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  // Soft-disable: hidden from new selections in the dropdown, but the row
  // is KEPT — GeminiProviderSetting.aiStudioModel/vertexAiModel now hold a
  // real FK to this table (see AddModelForeignKeysToGeminiProviderSettings
  // migration), so a model currently in use must never actually be
  // deleted out from under that reference. GeminiModelService.softDelete
  // just flips this flag instead of removing the row.
  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
