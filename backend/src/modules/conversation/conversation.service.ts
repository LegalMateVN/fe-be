import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { Conversation } from './entities/conversation.entity';

// Postgres unique violation — two bookings for the same pair at once.
const UNIQUE_VIOLATION = '23505';

// Who is looking at a thread, and who the other side is.
export interface ConversationParty {
  conversation: Conversation;
  // The account id of whoever is NOT the requester: where a message goes
  // and who its hint is for.
  otherUserId: number;
  viewerIsClient: boolean;
}

// The (client, lawyer) message threads of phase2-data-model.md §3.2. One
// thread per pair, kept across every consultation they have together.
@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(LawyerProfile)
    private readonly lawyerProfiles: Repository<LawyerProfile>,
  ) {}

  // Called while booking, inside the booking transaction, so a new
  // consultation always has a thread to talk in. The unique index on the
  // pair is what settles two simultaneous first bookings: the loser reads
  // the winner's row.
  async ensureForPair(
    manager: EntityManager,
    userId: number,
    lawyerProfileId: number,
  ): Promise<Conversation> {
    const repository = manager.getRepository(Conversation);
    const existing = await repository.findOne({
      where: { userId, lawyerProfileId },
    });
    if (existing) return existing;
    try {
      return await repository.save(
        repository.create({ userId, lawyerProfileId }),
      );
    } catch (error) {
      if ((error as { code?: string }).code !== UNIQUE_VIOLATION) throw error;
      const won = await repository.findOne({
        where: { userId, lawyerProfileId },
      });
      if (!won) throw error;
      return won;
    }
  }

  // Resolves the thread for whoever is asking and refuses anyone who is
  // not one of its two sides. A lawyer reaches their threads through
  // their own profile, never through a client id.
  async findForParticipant(
    slug: string,
    viewerUserId: number,
    viewerIsLawyer: boolean,
  ): Promise<ConversationParty> {
    const conversation = await this.conversations.findOne({ where: { slug } });
    if (!conversation) {
      throw new NotFoundException(t('conversation.notFound'));
    }
    if (viewerIsLawyer) {
      const profile = await this.lawyerProfiles.findOne({
        where: { id: conversation.lawyerProfileId },
        select: ['id', 'userId'],
      });
      if (!profile || profile.userId !== viewerUserId) {
        throw new ForbiddenException(t('conversation.notYours'));
      }
      return {
        conversation,
        otherUserId: conversation.userId,
        viewerIsClient: false,
      };
    }
    if (conversation.userId !== viewerUserId) {
      throw new ForbiddenException(t('conversation.notYours'));
    }
    const profile = await this.lawyerProfiles.findOne({
      where: { id: conversation.lawyerProfileId },
      select: ['id', 'userId'],
    });
    if (!profile) throw new NotFoundException(t('conversation.notFound'));
    return {
      conversation,
      otherUserId: profile.userId,
      viewerIsClient: true,
    };
  }

  // Every thread of a client, or of a lawyer, newest spoken first.
  async listFor(
    viewerUserId: number,
    viewerIsLawyer: boolean,
  ): Promise<Conversation[]> {
    if (!viewerIsLawyer) {
      return this.conversations.find({
        where: { userId: viewerUserId },
        order: { lastMessageAt: 'DESC', id: 'DESC' },
      });
    }
    const profile = await this.lawyerProfiles.findOne({
      where: { userId: viewerUserId },
      select: ['id'],
    });
    if (!profile) return [];
    return this.conversations.find({
      where: { lawyerProfileId: profile.id },
      order: { lastMessageAt: 'DESC', id: 'DESC' },
    });
  }

  // The inbox: every thread of this person with the account id of the
  // other side, resolved in one query.
  async listWithOtherParty(
    viewerUserId: number,
    viewerIsLawyer: boolean,
  ): Promise<{ conversation: Conversation; otherUserId: number }[]> {
    const rows = await this.conversations
      .createQueryBuilder('conversation')
      .innerJoin(
        LawyerProfile,
        'profile',
        'profile."id" = conversation."lawyerProfileId"',
      )
      .addSelect('profile."userId"', 'lawyerUserId')
      .where(
        viewerIsLawyer
          ? 'profile."userId" = :viewerUserId'
          : 'conversation."userId" = :viewerUserId',
        { viewerUserId },
      )
      .orderBy('conversation."lastMessageAt"', 'DESC', 'NULLS LAST')
      .addOrderBy('conversation."id"', 'DESC')
      .getRawAndEntities<{ lawyerUserId: number }>();
    return rows.entities.map((conversation, index) => ({
      conversation,
      otherUserId: viewerIsLawyer
        ? conversation.userId
        : Number(rows.raw[index].lawyerUserId),
    }));
  }

  // The thread of a pair we already know is a pair, because a
  // consultation of theirs is in hand. No access check: the caller got
  // the consultation through its own participant lookup.
  async findForPair(
    userId: number,
    lawyerProfileId: number,
  ): Promise<Conversation | null> {
    return this.conversations.findOne({ where: { userId, lawyerProfileId } });
  }

  async findByIds(ids: number[]): Promise<Conversation[]> {
    if (ids.length === 0) return [];
    return this.conversations.find({ where: { id: In(ids) } });
  }

  // Moves the thread to the top of both inboxes. Never moves it
  // backwards, so messages arriving out of order cannot un-sort it.
  async touch(conversationId: number, at: Date): Promise<void> {
    await this.conversations
      .createQueryBuilder()
      .update(Conversation)
      .set({ lastMessageAt: at })
      .where('id = :conversationId', { conversationId })
      .andWhere('("lastMessageAt" IS NULL OR "lastMessageAt" < :at)', { at })
      .execute();
  }
}
