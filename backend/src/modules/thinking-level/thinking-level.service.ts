import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateThinkingLevelDto } from './dto/create-thinking-level.dto';
import { UpdateThinkingLevelDto } from './dto/update-thinking-level.dto';
import { ThinkingLevel } from './entities/thinking-level.entity';

@Injectable()
export class ThinkingLevelService {
  constructor(
    @InjectRepository(ThinkingLevel)
    private readonly repository: Repository<ThinkingLevel>,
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

    Object.assign(level, dto);
    return this.repository.save(level);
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
