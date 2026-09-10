import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { CreateThinkingLevelDto } from './dto/create-thinking-level.dto';
import { UpdateThinkingLevelDto } from './dto/update-thinking-level.dto';
import { ThinkingLevel } from './entities/thinking-level.entity';

// thinkingBudget và maxOutputTokens CHIA CHUNG 1 quỹ token thật của Gemini
// (đã kiểm chứng bằng test gọi API thật: ép thinking_budget=2000 với
// max_output_tokens=60 ra response.text RỖNG HOÀN TOÀN — 60 token bị suy
// nghĩ ẩn chiếm hết trước khi kịp viết chữ, KHÔNG PHẢI 2 quỹ cộng dồn riêng
// biệt). Admin không còn tự đặt thinkingBudget được nữa (dễ đặt sai tỉ lệ —
// mức "Cao" từng bị đặt thinkingBudget=8192 > maxOutputTokens=4096, không
// còn chỗ nào cho câu trả lời, gây câu trả lời bị hụt/mất trắng thật) — thay
// vào đó MẶC ĐỊNH tự tính = nửa maxOutputTokens, đảm bảo nửa còn lại chắc
// chắn dành cho câu trả lời hiển thị dù model dùng hết ngân sách suy nghĩ.
const THINKING_BUDGET_RATIO = 0.5;

// Dev vẫn có thể tự gọi API kèm thinkingBudget rõ ràng để override giá trị
// tự tính ở trên (UI admin không dùng field này) — validate lại theo đúng
// tỉ lệ trần an toàn cũ, tránh lặp lại bug "Cao" từng đặt thinkingBudget
// vượt hẳn maxOutputTokens.
const MAX_THINKING_BUDGET_RATIO = 0.75;

@Injectable()
export class ThinkingLevelService {
  constructor(
    @InjectRepository(ThinkingLevel)
    private readonly repository: Repository<ThinkingLevel>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  // Dùng cho bộ chọn ở composer — chỉ mức đang bật, đúng thứ tự admin đặt.
  async findAllActive(): Promise<ThinkingLevel[]> {
    return this.repository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
  }

  // Dùng cho trang quản trị — thấy cả mức đã ẩn để có thể bật lại/sửa.
  async findAllForAdmin(): Promise<ThinkingLevel[]> {
    return this.repository.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
  }

  // Không còn UI nào gọi endpoint này (trang admin bỏ khả năng tạo mới, số
  // mức cố định) — giữ lại ở tầng API cho dev tự gọi trực tiếp khi cần thêm
  // mức mới (script/Postman), xem comment ở CreateThinkingLevelDto.
  async create(dto: CreateThinkingLevelDto): Promise<ThinkingLevel> {
    const existing = await this.repository.findOneBy({ key: dto.key });
    if (existing) {
      throw new ConflictException(
        t('thinkingLevel.keyExists', { key: dto.key }),
      );
    }

    if (dto.isDefault) {
      await this.clearCurrentDefault();
    }

    const thinkingBudget =
      dto.thinkingBudget !== undefined
        ? dto.thinkingBudget
        : Math.floor(dto.maxOutputTokens * THINKING_BUDGET_RATIO);
    if (dto.thinkingBudget !== undefined) {
      this.assertValidTokenBudget(thinkingBudget, dto.maxOutputTokens);
    }

    const level = this.repository.create({ ...dto, thinkingBudget });
    return this.repository.save(level);
  }

  async update(
    id: number,
    dto: UpdateThinkingLevelDto,
  ): Promise<ThinkingLevel> {
    const level = await this.repository.findOneBy({ id });
    if (!level) {
      throw new NotFoundException(t('thinkingLevel.notFound'));
    }

    if (dto.isDefault) {
      await this.clearCurrentDefault();
    }

    // ValidationPipe (transform: true) dựng dto qua class-transformer, LUÔN
    // tạo đủ mọi field khai báo trên UpdateThinkingLevelDto thành thuộc tính
    // riêng dù field đó không có trong body PATCH — giá trị là `undefined`,
    // không phải "không tồn tại" (đã kiểm chứng: Object.keys(dto) vẫn liệt
    // kê field không gửi lên). Object.assign(level, dto) ngây thơ do đó sẽ
    // GHI ĐÈ field không gửi thành undefined trên `level` (mất giá trị cũ
    // trong bộ nhớ trước khi save — TypeORM tình cờ bỏ qua cột undefined khi
    // build SQL UPDATE nên DB không bị xoá mất, nhưng logic đọc `level`
    // trong request này, như tính thinkingBudget bên dưới, sẽ đọc nhầm
    // undefined thay vì giá trị thật đang lưu). Chỉ merge field THỰC SỰ có
    // trong body.
    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(level, updates);

    if (dto.thinkingBudget !== undefined) {
      // Dev tự gọi API kèm thinkingBudget rõ ràng — tôn trọng giá trị đó
      // (đã merge vào `level` ở trên), chỉ validate lại theo maxOutputTokens
      // CUỐI CÙNG sau merge.
      this.assertValidTokenBudget(level.thinkingBudget, level.maxOutputTokens);
    } else if (dto.maxOutputTokens !== undefined) {
      // Không gửi thinkingBudget nhưng CÓ đổi maxOutputTokens (đúng path UI
      // admin dùng) — tự tính lại theo giá trị mới để giữ đúng tỉ lệ 50%.
      level.thinkingBudget = Math.floor(
        level.maxOutputTokens * THINKING_BUDGET_RATIO,
      );
    }
    // Còn lại (PATCH không đụng cả 2 field, vd chỉ đổi tên/trạng thái): GIỮ
    // NGUYÊN thinkingBudget đang có — dù đó là giá trị tự tính hay dev đã
    // override tay từ trước, không được để 1 lượt sửa KHÔNG LIÊN QUAN âm
    // thầm tính đè mất override đó.
    return this.repository.save(level);
  }

  // Chặn override thinkingBudget quá gần/vượt maxOutputTokens — xem giải
  // thích đầy đủ ở comment của MAX_THINKING_BUDGET_RATIO phía trên.
  private assertValidTokenBudget(
    thinkingBudget: number,
    maxOutputTokens: number,
  ): void {
    const limit = Math.floor(maxOutputTokens * MAX_THINKING_BUDGET_RATIO);
    if (thinkingBudget > limit) {
      throw new BadRequestException(
        t('thinkingLevel.thinkingBudgetExceeded', {
          thinkingBudget,
          ratioPercent: MAX_THINKING_BUDGET_RATIO * 100,
          maxOutputTokens,
          limit,
        }),
      );
    }
  }

  // Soft-disable, không xoá cứng — message cũ vẫn còn tham chiếu
  // thinkingLevelId, xoá cứng sẽ để lại reference gãy vô nghĩa hơn là ẩn đi.
  async softDelete(id: number): Promise<ThinkingLevel> {
    const level = await this.repository.findOneBy({ id });
    if (!level) {
      throw new NotFoundException(t('thinkingLevel.notFound'));
    }

    level.isActive = false;
    // Mức mặc định bị ẩn thì không còn ý nghĩa là "mặc định" nữa —
    // resolveForRequest() tự rơi về mức active đầu tiên thay thế.
    level.isDefault = false;
    return this.repository.save(level);
  }

  // Đếm theo message role="assistant" (chỉ tin nhắn AI mới gắn thinkingLevelId
  // — xem comment trong chat-message.schema.ts), lấy mức có nhiều lượt dùng
  // nhất để FE hiện badge "được nhiều người tin dùng" ở bộ chọn composer.
  // Chỉ xét trong `activeIds` (mức admin còn cho chọn) — nếu không giới hạn,
  // 1 mức đã bị ẩn nhưng từng dùng nhiều trong quá khứ có thể "thắng" và làm
  // badge không hiện ở bất kỳ mức nào đang hiển thị, dù có mức đang active
  // đáng được đề xuất hơn. null khi activeIds rỗng hoặc chưa có message nào.
  //
  // Sort phụ theo _id (thinkingLevelId) khi hoà điểm — bắt buộc phải có, vì
  // MongoDB KHÔNG đảm bảo thứ tự ổn định giữa các bản ghi bằng điểm ở
  // $sort: { count: -1 } một mình: đã kiểm chứng thật, gọi lại nhiều lần với
  // cùng dữ liệu (hoà điểm) ra kết quả khác nhau giữa các lần gọi. Không có
  // khoá phụ này thì badge "nhảy" ngẫu nhiên giữa các mức mỗi lần fetch.
  async getMostUsedThinkingLevelId(
    activeIds: number[],
  ): Promise<number | null> {
    if (activeIds.length === 0) return null;

    const [top] = await this.chatMessageModel.aggregate<{
      _id: number;
      count: number;
    }>([
      { $match: { role: 'assistant', thinkingLevelId: { $in: activeIds } } },
      { $group: { _id: '$thinkingLevelId', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 1 },
    ]);
    return top?._id ?? null;
  }

  private async clearCurrentDefault(): Promise<void> {
    await this.repository.update({ isDefault: true }, { isDefault: false });
  }

  // Nguồn sự thật duy nhất cho "mức nào áp dụng cho request này" — dùng bởi
  // ChatMessagesService trước khi gọi AI service. Luôn trả về 1 mức hợp lệ
  // (fail-safe qua 2 lớp fallback), chỉ throw khi DB thực sự không còn mức
  // active nào (không nên xảy ra sau migration seed, nhưng admin có thể vô
  // hiệu hoá hết nếu không cẩn thận).
  async resolveForRequest(
    requestedId: number | null | undefined,
  ): Promise<ThinkingLevel> {
    if (requestedId != null) {
      const requested = await this.repository.findOneBy({
        id: requestedId,
        isActive: true,
      });
      if (requested) return requested;
    }

    const defaultLevel = await this.repository.findOneBy({
      isDefault: true,
      isActive: true,
    });
    if (defaultLevel) return defaultLevel;

    const [fallback] = await this.findAllActive();
    if (fallback) return fallback;

    throw new InternalServerErrorException(t('thinkingLevel.noneActive'));
  }
}
