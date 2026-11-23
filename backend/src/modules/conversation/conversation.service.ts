import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, In, Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { User } from '../user/entities/user.entity';
import { Conversation } from './entities/conversation.entity';

// Postgres unique violation — two bookings for the same pair at once.
const UNIQUE_VIOLATION = '23505';

// Where an inbox page ended: the last thread's sort key. lastMessageAt is
// written from a JS Date (touch), so the millisecond ISO string in the
// cursor compares exactly with the stored value.
export interface ConversationCursor {
  lastMessageAt: Date | null;
  id: number;
}

// "<ISO time or nothing>|<id>" — opaque to the client, which only passes
// back the nextCursor it was given (the same shape as the AI chat
// sessions' cursor).
export const CONVERSATION_CURSOR_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z)?\|\d+$/;

export function encodeConversationCursor(
  conversation: Pick<Conversation, 'lastMessageAt' | 'id'>,
): string {
  return `${conversation.lastMessageAt?.toISOString() ?? ''}|${conversation.id}`;
}

// The DTO has already checked the shape against the pattern above.
export function decodeConversationCursor(cursor: string): ConversationCursor {
  const [at, id] = cursor.split('|');
  return { lastMessageAt: at ? new Date(at) : null, id: Number(id) };
}

// A name typed into the search box is matched as text, not as a pattern.
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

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

  // The inbox: the threads of this person with the account id of the
  // other side, resolved in one query. Without `limit` it is every thread
  // (GET /conversations, which the mobile app still reads whole); with it,
  // one page after `after`, in the same order, so the web list can load
  // as it scrolls. `search` keeps the threads whose other side's name
  // contains it, accents and case aside — a deleted account has no name
  // left to match (§7).
  async listWithOtherParty(
    viewerUserId: number,
    viewerIsLawyer: boolean,
    options: {
      limit?: number;
      after?: ConversationCursor;
      search?: string;
    } = {},
  ): Promise<{ conversation: Conversation; otherUserId: number }[]> {
    const query = this.conversations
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
      );

    const search = options.search?.trim();
    if (search) {
      query
        .innerJoin(
          User,
          'other',
          viewerIsLawyer
            ? 'other."id" = conversation."userId"'
            : 'other."id" = profile."userId"',
        )
        .andWhere('other."deletedAt" IS NULL')
        // Accents and case aside, like the other name searches
        // (UserService, ConsultationService): "vinh" finds "Vĩnh", which
        // is how names get typed on a phone.
        .andWhere(
          `unaccent(LOWER(other."name")) LIKE unaccent(LOWER(:pattern)) ESCAPE '\\'`,
          { pattern: `%${escapeLike(search)}%` },
        );
    }

    // Keyset paging on the sort below (lastMessageAt DESC NULLS LAST, id
    // DESC): everything that sorts after the last row shown. A thread that
    // moved up meanwhile is simply not "after" any more, so a page never
    // repeats one.
    const after = options.after;
    if (after?.lastMessageAt) {
      query.andWhere(
        new Brackets((where) =>
          where
            .where('conversation."lastMessageAt" < :afterAt')
            .orWhere(
              'conversation."lastMessageAt" = :afterAt AND conversation."id" < :afterId',
            )
            .orWhere('conversation."lastMessageAt" IS NULL'),
        ),
        { afterAt: after.lastMessageAt, afterId: after.id },
      );
    } else if (after) {
      query.andWhere(
        'conversation."lastMessageAt" IS NULL AND conversation."id" < :afterId',
        { afterId: after.id },
      );
    }

    query
      .orderBy('conversation."lastMessageAt"', 'DESC', 'NULLS LAST')
      .addOrderBy('conversation."id"', 'DESC');
    if (options.limit) query.limit(options.limit);

    const rows = await query.getRawAndEntities<{ lawyerUserId: number }>();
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
