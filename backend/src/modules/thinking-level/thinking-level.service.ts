import {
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

@Injectable()
export class ThinkingLevelService {
  constructor(
    @InjectRepository(ThinkingLevel)
    private readonly repository: Repository<ThinkingLevel>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  // Used by the composer's picker — only enabled levels, in the exact
  // order the admin set.
  async findAllActive(): Promise<ThinkingLevel[]> {
    return this.repository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
  }

  // Used by the admin page — shows hidden levels too so they can be
  // re-enabled/edited.
  async findAllForAdmin(): Promise<ThinkingLevel[]> {
    return this.repository.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
  }

  // No UI calls this endpoint anymore (the admin page removed the ability
  // to create new ones, a fixed set of levels) — kept at the API layer
  // for a dev to call directly when a new level is needed (script/
  // Postman), see the comment on CreateThinkingLevelDto.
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

    const level = this.repository.create(dto);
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

    // ValidationPipe (transform: true) builds the dto via
    // class-transformer, which ALWAYS creates every field declared on
    // UpdateThinkingLevelDto as its own property even when that field
    // isn't in the PATCH body — its value is `undefined`, not "doesn't
    // exist" (verified: Object.keys(dto) still lists a field that wasn't
    // sent). A naive Object.assign(level, dto) would therefore OVERWRITE
    // an unsent field with undefined on `level` — only merge fields that
    // ACTUALLY exist in the body.
    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(level, updates);

    return this.repository.save(level);
  }

  // Soft-disable, not a hard delete — old messages still reference
  // thinkingLevelId, and a hard delete would leave a broken reference,
  // worse than just hiding it.
  async softDelete(id: number): Promise<ThinkingLevel> {
    const level = await this.repository.findOneBy({ id });
    if (!level) {
      throw new NotFoundException(t('thinkingLevel.notFound'));
    }

    level.isActive = false;
    // A hidden default level no longer makes sense as "the default" —
    // resolveForRequest() falls back to the first active level instead.
    level.isDefault = false;
    return this.repository.save(level);
  }

  // Counts by role="assistant" messages (only AI messages carry a
  // thinkingLevelId — see the comment in chat-message.schema.ts), takes
  // the level with the most uses so the FE can show a "most trusted"
  // badge in the composer's picker. Only considers `activeIds` (levels
  // the admin still allows choosing) — without this limit, a hidden level
  // that was heavily used in the past could "win" and leave the badge
  // showing on no currently-displayed level at all, even though an active
  // level would deserve the recommendation more. null when activeIds is
  // empty or there's no message yet.
  //
  // A secondary sort by _id (thinkingLevelId) on ties is REQUIRED, since
  // MongoDB does NOT guarantee stable ordering between records tied on
  // $sort: { count: -1 } alone — really verified: calling this repeatedly
  // with the same (tied) data produced different results across calls.
  // Without this tiebreaker, the badge would "jump" randomly between
  // levels on every fetch.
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

  // The single source of truth for "which level applies to this request"
  // — used by ChatMessagesService before calling the AI service. Always
  // returns a valid level (fail-safe through 2 fallback layers), only
  // throws when the DB genuinely has no active level left (shouldn't
  // happen after the seed migration, but an admin could disable them all
  // if not careful).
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
