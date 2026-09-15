import { MigrationInterface, QueryRunner } from 'typeorm';

// Answer-style guidance hand-written by the admin per level (e.g. "Think
// simply, get straight to the point") — optional, ALWAYS appended by the
// AI service ON TOP OF the automatic length guidance (derived from
// maxOutputTokens - thinkingBudget), never replacing it. NULL = only the
// automatic length guidance is used. See
// GenerationService._build_length_guidance on the AI service side.
export class AddPromptGuidanceToThinkingLevels1700000000014
  implements MigrationInterface
{
  name = 'AddPromptGuidanceToThinkingLevels1700000000014';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "promptGuidance" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "promptGuidance"`,
    );
  }
}
