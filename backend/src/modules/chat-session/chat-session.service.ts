import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import {
  ChatMessage,
  TokenUsage,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from './entities/chat-session.entity';

// Matches MESSAGES_PAGE_SIZE in chat-messages.service.ts — the same page
// size for both lazy-load flavors (messages + session list).
const SESSIONS_PAGE_SIZE = 30;

export interface GetUserSessionsResult {
  // Always returns ALL of them, no pagination — the pinned count is
  // always small, and the sidebar also shows the "PINNED" section in
  // full separately, regardless of how far scrolled into "RECENT".
  pinned: ChatSession[];
  recent: ChatSession[];
  // null = reached the oldest UNPINNED session, nothing more to load.
  nextCursor: string | null;
}

export interface ChatHistoryMemory {
  historySummary: string | null;
  summarizedUpToMessageId: string | null;
}

// A 2-column keyset cursor "updatedAt|id" (not offset/skip — gets slower
// as the list grows, same reason getSessionMessages uses an _id-based
// cursor instead of skip). updatedAt alone isn't enough: reorderSession()
// assigns an updatedAt interpolated between 2 neighboring sessions, so
// values can collide across multiple sessions — adding id as a
// tiebreaker keeps the order always stable.
function encodeSessionsCursor(session: ChatSession): string {
  return `${session.updatedAt.toISOString()}|${session.id}`;
}

function decodeSessionsCursor(cursor: string): { updatedAt: Date; id: number } {
  const [updatedAtStr, idStr] = cursor.split('|');
  return { updatedAt: new Date(updatedAtStr), id: Number(idStr) };
}

@Injectable()
export class ChatSessionService {
  constructor(
    @InjectRepository(ChatSession)
    private readonly sessionRepository: Repository<ChatSession>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  async createSession(
    userId: number,
    title: string = 'Cuộc trò chuyện mới',
  ): Promise<ChatSession> {
    const session = this.sessionRepository.create({
      title,
      slug: randomUUID(),
      user: { id: userId },
    });
    return this.sessionRepository.save(session);
  }

  async getUserSessions(
    userId: number,
    cursor?: string,
    limit: number = SESSIONS_PAGE_SIZE,
  ): Promise<GetUserSessionsResult> {
    const pinned = await this.sessionRepository.find({
      where: { user: { id: userId }, isPinned: true },
      order: { updatedAt: 'DESC' },
    });

    const qb = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.userId = :userId', { userId })
      .andWhere('session.isPinned = false');

    if (cursor) {
      const decoded = decodeSessionsCursor(cursor);
      qb.andWhere(
        '(session.updatedAt, session.id) < (:cursorUpdatedAt, :cursorId)',
        {
          cursorUpdatedAt: decoded.updatedAt,
          cursorId: decoded.id,
        },
      );
    }

    // Fetches one extra record to know whether an older page still
    // exists, without a separate total session count (same as
    // getSessionMessages).
    const page = await qb
      .orderBy('session.updatedAt', 'DESC')
      .addOrderBy('session.id', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasMore = page.length > limit;
    const recent = hasMore ? page.slice(0, limit) : page;

    return {
      pinned,
      recent,
      nextCursor: hasMore
        ? encodeSessionsCursor(recent[recent.length - 1])
        : null,
    };
  }

  // Ownership check reused by ChatMessagesService before it touches Mongo.
  async getSessionForUser(
    sessionId: number,
    userId: number,
  ): Promise<ChatSession> {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: ['user'],
    });

    if (!session) throw new NotFoundException(t('chatSession.notFound'));
    if (session.user.id !== userId)
      throw new ForbiddenException(t('chatSession.forbidden'));

    return session;
  }

  // Looked up once when the FE opens the /sessions/:slug URL directly
  // (bookmark, reload, shared link) and that session isn't already in the
  // loaded sidebar list — returns the real id for the FE to use in every
  // other API as before.
  async getSessionBySlugForUser(
    slug: string,
    userId: number,
  ): Promise<ChatSession> {
    const session = await this.sessionRepository.findOne({
      where: { slug },
      relations: ['user'],
    });

    if (!session) throw new NotFoundException(t('chatSession.notFound'));
    if (session.user.id !== userId)
      throw new ForbiddenException(t('chatSession.forbidden'));

    return session;
  }

  async touchSession(sessionId: number): Promise<void> {
    await this.sessionRepository.update(sessionId, { updatedAt: new Date() });
  }

  // Accumulates the tokens of one question-answer turn (or one AI
  // auto-naming call) into the session's totals — called internally from
  // ChatMessagesService, right after ownership was already checked at the
  // start of the request, so it's not re-checked here (same as
  // touchSession). Uses a raw expression to add atomically right in SQL
  // (avoiding a read-modify-write race if 2 requests on the same session
  // run in parallel), and preserves the old updatedAt like
  // updateSession() — a token update isn't real chat activity, so it must
  // not bump updatedAt on its own.
  async addTokenUsage(
    sessionId: number,
    usage: Pick<
      TokenUsage,
      'promptTokens' | 'answerTokens' | 'thinkingTokens' | 'totalTokens'
    >,
  ): Promise<void> {
    const session = await this.sessionRepository.findOneByOrFail({
      id: sessionId,
    });

    await this.sessionRepository
      .createQueryBuilder()
      .update(ChatSession)
      .set({
        totalPromptTokens: () => `"totalPromptTokens" + :promptTokens`,
        totalAnswerTokens: () => `"totalAnswerTokens" + :answerTokens`,
        totalThinkingTokens: () => `"totalThinkingTokens" + :thinkingTokens`,
        totalTokens: () => `"totalTokens" + :totalTokens`,
        updatedAt: session.updatedAt,
      })
      .where('id = :id', {
        id: sessionId,
        promptTokens: usage.promptTokens,
        answerTokens: usage.answerTokens,
        thinkingTokens: usage.thinkingTokens,
        totalTokens: usage.totalTokens,
      })
      .execute();
  }

  // The AI conversation memory of a session (see ChatHistoryMemoryService)
  // — both columns are select: false, so they are read only here.
  async getHistoryMemory(sessionId: number): Promise<ChatHistoryMemory> {
    const session = await this.sessionRepository
      .createQueryBuilder('session')
      .select([
        'session.id',
        'session.historySummary',
        'session.summarizedUpToMessageId',
      ])
      .where('session.id = :id', { id: sessionId })
      .getOne();

    return {
      historySummary: session?.historySummary ?? null,
      summarizedUpToMessageId: session?.summarizedUpToMessageId ?? null,
    };
  }

  // Saves a new rolling summary only if nobody else moved the summary on
  // since `expectedUpToMessageId` was read (another backend instance
  // summarizing the same session at the same time) — returns false when
  // it lost that race, so a stale summary never overwrites a newer one.
  // Like addTokenUsage, keeps updatedAt: this is not chat activity.
  async saveHistorySummary(
    sessionId: number,
    summary: string,
    summarizedUpToMessageId: string,
    expectedUpToMessageId: string | null,
  ): Promise<boolean> {
    const query = this.sessionRepository
      .createQueryBuilder()
      .update(ChatSession)
      .set({
        historySummary: summary,
        summarizedUpToMessageId,
        updatedAt: () => '"updatedAt"',
      })
      .where('id = :id', { id: sessionId });

    if (expectedUpToMessageId === null) {
      query.andWhere('"summarizedUpToMessageId" IS NULL');
    } else {
      query.andWhere('"summarizedUpToMessageId" = :expected', {
        expected: expectedUpToMessageId,
      });
    }

    const result = await query.execute();
    return (result.affected ?? 0) > 0;
  }

  // Pinning/renaming (including AI auto-naming) is a metadata edit, not
  // real chat activity, so it must not change updatedAt (avoids an old
  // session jumping to the top of "Recent" just from being pinned/
  // renamed). @UpdateDateColumn auto-bumps updatedAt on EVERY UPDATE
  // (including Repository.update(), not just save()) unless that column
  // is explicitly assigned in the payload — so the old value must be put
  // back into the patch to "override" that automatic behavior.
  async updateSession(
    sessionId: number,
    userId: number,
    updates: { title?: string; isPinned?: boolean },
  ): Promise<ChatSession> {
    const session = await this.getSessionForUser(sessionId, userId);

    const patch: Partial<ChatSession> = { updatedAt: session.updatedAt };
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.isPinned !== undefined) patch.isPinned = updates.isPinned;

    await this.sessionRepository.update(sessionId, patch);

    return this.sessionRepository.findOneByOrFail({ id: sessionId });
  }

  async deleteSession(sessionId: number, userId: number): Promise<void> {
    await this.getSessionForUser(sessionId, userId);

    await this.chatMessageModel.deleteMany({ sessionId });
    await this.sessionRepository.delete(sessionId);
  }

  // Drag-and-drop reordering in the sidebar: reuses the updatedAt column
  // itself (instead of adding a separate "manual position" column) by
  // assigning the just-dragged session a timestamp BETWEEN its 2 new
  // neighbors — so it naturally "falls into the right spot" while the
  // list still sorts by updatedAt DESC as before, and still jumps to the
  // top normally afterward if the user actually continues chatting in
  // this session (touchSession overwrites it with the current time).
  async reorderSession(
    sessionId: number,
    userId: number,
    prevSessionId: number | null,
    nextSessionId: number | null,
  ): Promise<ChatSession> {
    await this.getSessionForUser(sessionId, userId);

    const [prevSession, nextSession] = await Promise.all([
      prevSessionId ? this.getSessionForUser(prevSessionId, userId) : null,
      nextSessionId ? this.getSessionForUser(nextSessionId, userId) : null,
    ]);

    let newUpdatedAt: Date;

    if (prevSession && nextSession) {
      newUpdatedAt = new Date(
        (prevSession.updatedAt.getTime() + nextSession.updatedAt.getTime()) / 2,
      );
    } else if (nextSession) {
      // Dropped at the top of the list — make it newer than everything
      // that exists.
      newUpdatedAt = new Date();
    } else if (prevSession) {
      // Dropped at the bottom of the list — make it older than the
      // session right above it.
      newUpdatedAt = new Date(prevSession.updatedAt.getTime() - 1000);
    } else {
      newUpdatedAt = new Date();
    }

    await this.sessionRepository.update(sessionId, {
      updatedAt: newUpdatedAt,
    });

    return this.sessionRepository.findOneByOrFail({ id: sessionId });
  }
}
