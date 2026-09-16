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

  // Soft-disable, not a hard delete: GeminiProviderSetting.aiStudioModel/
  // vertexAiModel now hold a real FK to this table (see
  // AddModelForeignKeysToGeminiProviderSettings migration), so a model
  // currently assigned there must keep existing even after being "removed"
  // from the dropdown — same reasoning as ThinkingLevel's softDelete.
  async softDelete(id: number): Promise<GeminiModel> {
    const model = await this.repository.findOneBy({ id });
    if (!model) {
      throw new NotFoundException(t('geminiModel.notFound'));
    }

    model.isActive = false;
    return this.repository.save(model);
  }

  // Used by GeminiProviderService to validate an aiStudioModelId/
  // vertexAiModelId before saving — without this, an id that doesn't
  // exist would only surface as a raw Postgres FK-violation error instead
  // of a clean 404. Deliberately does NOT require isActive: true, since an
  // admin can legitimately keep (or re-select) a model that was soft-
  // disabled after being assigned.
  async findOneOrThrow(id: number): Promise<GeminiModel> {
    const model = await this.repository.findOneBy({ id });
    if (!model) {
      throw new NotFoundException(t('geminiModel.notFound'));
    }
    return model;
  }
}
