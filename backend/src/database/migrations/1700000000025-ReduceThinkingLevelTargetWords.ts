import { MigrationInterface, QueryRunner } from 'typeorm';

// Giảm targetWords của 3 mức seed sẵn (low/medium/high) — đo thật đã xác
// nhận targetWords ảnh hưởng trực tiếp tới thời gian "generate" kể cả khi
// thinking_config vẫn AUTOMATIC (thinking_budget=-1): cùng dạng câu hỏi, mức
// "Thấp" (150 từ) mất ~13s, mức "Trung bình" (300 từ) mất ~21-26s — xem
// latency-optimization-notes.md (repo ai) mục "target_words measurably
// affects generate time". Trước đây admin CHỈ chọn được giữa các mốc cố định
// trong LENGTH_PRESETS (frontend/app/admin/(protected)/ai-management/
// page.tsx) — 100 từ (hoặc bất kỳ số nào không khớp mốc nào) không chọn
// được qua UI, phải hạ thẳng mốc của từng preset.
//
// CHỈ đổi targetWords, KHÔNG đụng maxOutputTokens — trần token giữ nguyên
// (không hạ theo) vì targetWords thấp hơn với cùng 1 trần rộng chỉ CÀNG an
// toàn hơn cho rủi ro cắt cụt câu trả lời (finish_reason=MAX_TOKENS, xem
// migration 022 RaiseThinkingLevelTokenCeilings) — không phải rủi ro ngược
// lại.
//
// Điều kiện "targetWords" = <giá trị cũ ĐANG BIẾT> đảm bảo không hạ giá trị
// nếu admin đã tự chỉnh tay sang con số khác migration 019/016 (xác nhận
// trước khi viết migration này: dữ liệu production thật tại thời điểm viết
// vẫn đúng y hệt 150/300/900 — chưa bị chỉnh tay), giữ đúng tinh thần thận
// trọng của các migration ThinkingLevels trước đó.
export class ReduceThinkingLevelTargetWords1700000000025
  implements MigrationInterface
{
  name = 'ReduceThinkingLevelTargetWords1700000000025';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 100
      WHERE "key" = 'low' AND "targetWords" = 150
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 200
      WHERE "key" = 'medium' AND "targetWords" = 300
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 600
      WHERE "key" = 'high' AND "targetWords" = 900
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 150
      WHERE "key" = 'low' AND "targetWords" = 100
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 300
      WHERE "key" = 'medium' AND "targetWords" = 200
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 900
      WHERE "key" = 'high' AND "targetWords" = 600
    `);
  }
}
