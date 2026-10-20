import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { omitUndefined } from 'src/common/omit-undefined';
import { t } from 'src/i18n/messages';
import { In, Repository } from 'typeorm';
import {
  CreatePracticeAreaDto,
  UpdatePracticeAreaDto,
} from './dto/practice-area.dto';
import { PracticeArea } from './entities/practice-area.entity';

@Injectable()
export class PracticeAreaService {
  constructor(
    @InjectRepository(PracticeArea)
    private readonly repository: Repository<PracticeArea>,
  ) {}

  findActive(): Promise<PracticeArea[]> {
    return this.repository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
  }

  findAll(): Promise<PracticeArea[]> {
    return this.repository.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
  }

  // Used when a lawyer picks their areas — every id must exist AND be
  // active, otherwise a hidden area could be attached through the API.
  async findActiveByIdsOrThrow(ids: number[]): Promise<PracticeArea[]> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) return [];

    const areas = await this.repository.findBy({
      id: In(uniqueIds),
      isActive: true,
    });
    if (areas.length !== uniqueIds.length) {
      throw new BadRequestException(t('practiceArea.invalidSelection'));
    }
    return areas;
  }

  async create(dto: CreatePracticeAreaDto): Promise<PracticeArea> {
    await this.assertUnique(dto.name, dto.slug);
    return this.repository.save(this.repository.create(dto));
  }

  async update(id: number, dto: UpdatePracticeAreaDto): Promise<PracticeArea> {
    const area = await this.repository.findOneBy({ id });
    if (!area) {
      throw new NotFoundException(t('practiceArea.notFound'));
    }
    await this.assertUnique(dto.name, dto.slug, id);
    Object.assign(area, omitUndefined(dto));
    return this.repository.save(area);
  }

  private async assertUnique(
    name: string | undefined,
    slug: string | undefined,
    exceptId?: number,
  ): Promise<void> {
    const conditions = [
      ...(name ? [{ name }] : []),
      ...(slug ? [{ slug }] : []),
    ];
    if (conditions.length === 0) return;

    const existing = await this.repository.findOne({ where: conditions });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(t('practiceArea.duplicate'));
    }
  }
}
