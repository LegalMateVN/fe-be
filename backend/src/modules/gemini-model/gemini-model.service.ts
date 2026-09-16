import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { CreateGeminiModelDto } from './dto/create-gemini-model.dto';
import { UpdateGeminiModelDto } from './dto/update-gemini-model.dto';
import { GeminiModel } from './entities/gemini-model.entity';

@Injectable()
export class GeminiModelService {
  constructor(
    @InjectRepository(GeminiModel)
    private readonly repository: Repository<GeminiModel>,
  ) {}

  async findAll(): Promise<GeminiModel[]> {
    return this.repository.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
  }

  async create(dto: CreateGeminiModelDto): Promise<GeminiModel> {
    const existing = await this.repository.findOneBy({ name: dto.name });
    if (existing) {
      throw new ConflictException(
        t('geminiModel.nameExists', { name: dto.name }),
      );
    }

    const model = this.repository.create(dto);
    return this.repository.save(model);
  }

  async update(id: number, dto: UpdateGeminiModelDto): Promise<GeminiModel> {
    const model = await this.repository.findOneBy({ id });
    if (!model) {
      throw new NotFoundException(t('geminiModel.notFound'));
    }

    if (dto.name && dto.name !== model.name) {
      const existing = await this.repository.findOneBy({ name: dto.name });
      if (existing) {
        throw new ConflictException(
          t('geminiModel.nameExists', { name: dto.name }),
        );
      }
    }

    // ValidationPipe (transform: true) always materializes every field
    // declared on the DTO even when it's absent from the PATCH body (value
    // `undefined`) — filter out `undefined` before merging so an omitted
    // field doesn't get overwritten (same reasoning as
    // ThinkingLevelService.update).
    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(model, updates);

    return this.repository.save(model);
  }

  // Hard delete — unlike ThinkingLevel (soft-delete because ChatMessage
  // holds an FK to thinkingLevelId): GeminiProviderSetting stores the model
  // as free text, not an FK to this table, so removing a row here never
  // leaves a dangling reference anywhere.
  async remove(id: number): Promise<void> {
    const result = await this.repository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(t('geminiModel.notFound'));
    }
  }
}
