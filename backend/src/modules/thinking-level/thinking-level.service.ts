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
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { CreateThinkingLevelDto } from './dto/create-thinking-level.dto';
import { UpdateThinkingLevelDto } from './dto/update-thinking-level.dto';
import { ThinkingLevel } from './entities/thinking-level.entity';

// thinkingBudget và maxOutputTokens CHIA CHUNG 1 quỹ token thật của Gemini
// (đã kiểm chứng bằng test gọi API thật: ép thinking_budget=2000 với
// max_output_tokens=60 ra response.text RỖNG HOÀN TOÀN — 60 token bị suy
// nghĩ ẩn chiếm hết trước khi kịp viết chữ, KHÔNG PHẢI 2 quỹ cộng dồn riêng
// biệt). Giới hạn tỉ lệ này để luôn chừa đủ chỗ cho câu trả lời — mức "Cao"
// từng bị đặt thinkingBudget=8192 > maxOutputTokens=4096 (vượt hẳn, không
// còn chỗ nào cho câu trả lời) gây câu trả lời bị hụt/mất trắng thật.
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

  async create(dto: CreateThinkingLevelDto): Promise<ThinkingLevel> {
    const existing = await this.repository.findOneBy({ key: dto.key });
    if (existing) {
      throw new ConflictException(`Key "${dto.key}" đã tồn tại`);
    }

    this.assertValidTokenBudget(dto.thinkingBudget, dto.maxOutputTokens);

    if (dto.isDefault) {
      await this.clearCurrentDefault();
    }

    const level = this.repository.create(dto);
    return this.repository.save(level);
  }

  async update(
    id: number,
    dto: UpdateThinkingLevelDto,
  ): Promise<ThinkingLevel> {
    const level = await this.repository.findOneBy({ id });
    if (!level) {
      throw new NotFoundException('Không tìm thấy mức độ suy nghĩ');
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
    // trong bộ nhớ trước khi validate/save — TypeORM tình cờ bỏ qua cột
    // undefined khi build SQL UPDATE nên DB không bị xoá mất, nhưng logic
    // đọc `level` trong request này, như assertValidTokenBudget bên dưới,
    // sẽ đọc nhầm undefined thay vì giá trị thật đang lưu). Chỉ merge field
    // THỰC SỰ có trong body.
    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(level, updates);

    // Validate SAU KHI merge đúng — PATCH có thể chỉ gửi 1 trong 2 field, nên
    // phải xét giá trị CUỐI CÙNG (cũ + mới đè lên) chứ không chỉ mỗi phần vừa
    // gửi, nếu không sẽ lọt qua trường hợp sửa 1 field làm field còn lại
    // (giữ nguyên từ trước) trở nên không hợp lệ.
    this.assertValidTokenBudget(level.thinkingBudget, level.maxOutputTokens);
    return this.repository.save(level);
  }

  // Chặn admin lưu 1 mức có thinkingBudget quá gần/vượt maxOutputTokens —
  // xem giải thích đầy đủ ở comment của MAX_THINKING_BUDGET_RATIO phía trên.
  private assertValidTokenBudget(
    thinkingBudget: number,
    maxOutputTokens: number,
  ): void {
    const limit = Math.floor(maxOutputTokens * MAX_THINKING_BUDGET_RATIO);
    if (thinkingBudget > limit) {
      throw new BadRequestException(
        `thinkingBudget (${thinkingBudget}) không được vượt quá ` +
          `${MAX_THINKING_BUDGET_RATIO * 100}% của maxOutputTokens ` +
          `(${maxOutputTokens}) — thinking và câu trả lời DÙNG CHUNG 1 quỹ ` +
          `token của Gemini, đặt quá gần/vượt trần sẽ làm câu trả lời bị ` +
          `cắt cụt hoặc mất trắng. Tối đa cho phép hiện tại: ${limit}.`,
      );
    }
  }

  // Soft-disable, không xoá cứng — message cũ vẫn còn tham chiếu
  // thinkingLevelId, xoá cứng sẽ để lại reference gãy vô nghĩa hơn là ẩn đi.
  async softDelete(id: number): Promise<ThinkingLevel> {
    const level = await this.repository.findOneBy({ id });
    if (!level) {
      throw new NotFoundException('Không tìm thấy mức độ suy nghĩ');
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

    throw new InternalServerErrorException(
      'Không còn mức độ suy nghĩ nào đang bật — admin cần kích hoạt lại ít nhất 1 mức',
    );
  }
}
