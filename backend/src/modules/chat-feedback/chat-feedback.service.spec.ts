import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { ChatFeedbackService } from './chat-feedback.service';
import {
  ChatMessageFeedback,
  FeedbackRating,
  FeedbackReasonCode,
} from './entities/chat-message-feedback.entity';

const ANSWER_ID = '665f1c2e9b1d4a0012345678';
const QUESTION_ID = '665f1c2e9b1d4a0012345677';

type Row = Partial<ChatMessageFeedback>;

// An in-memory stand-in for the feedback repository: one row per
// (messageId, userId), like the unique index.
function fakeRepo() {
  const rows: Row[] = [];
  const repo = {
    rows,
    create: (row: Row) => ({ ...row }),
    findOne: ({ where }: { where: Row }) =>
      Promise.resolve(
        rows.find(
          (r) => r.messageId === where.messageId && r.userId === where.userId,
        ) ?? null,
      ),
    save: (row: Row) => {
      if (!rows.includes(row)) {
        row.id = rows.length + 1;
        rows.push(row);
      }
      return Promise.resolve(row);
    },
    delete: (where: Row) => {
      const index = rows.findIndex(
        (r) => r.messageId === where.messageId && r.userId === where.userId,
      );
      if (index !== -1) rows.splice(index, 1);
      return Promise.resolve({});
    },
  };
  return repo;
}

function setup(message: Record<string, unknown> | null, owner = 3) {
  const repo = fakeRepo();
  const messages = {
    findById: () => ({ lean: () => Promise.resolve(message) }),
  };
  const chatSessionService = {
    getSessionForUser: jest.fn((_sessionId: number, userId: number) =>
      userId === owner
        ? Promise.resolve({})
        : Promise.reject(new ForbiddenException()),
    ),
  };
  const service = new ChatFeedbackService(
    repo as unknown as Repository<ChatMessageFeedback>,
    messages as unknown as Model<ChatMessage>,
    chatSessionService as unknown as ChatSessionService,
  );
  return { service, repo };
}

const answer = {
  _id: ANSWER_ID,
  sessionId: 7,
  role: 'assistant',
  requestId: 'req-1',
};

describe('ChatFeedbackService.setFeedback', () => {
  it('stores a 👎 with its reason and the answer request_id', async () => {
    const { service, repo } = setup(answer);
    const result = await service.setFeedback(3, ANSWER_ID, {
      rating: FeedbackRating.DOWN,
      reasonCode: FeedbackReasonCode.WRONG,
      reason: 'Sai điều luật',
    });
    expect(result).toEqual({
      rating: 'down',
      reasonCode: 'wrong',
      reason: 'Sai điều luật',
    });
    expect(repo.rows).toEqual([
      expect.objectContaining({
        messageId: ANSWER_ID,
        userId: 3,
        sessionId: 7,
        requestId: 'req-1',
      }),
    ]);
  });

  it('re-rating updates the same row and 👍 drops the reason', async () => {
    const { service, repo } = setup(answer);
    await service.setFeedback(3, ANSWER_ID, {
      rating: FeedbackRating.DOWN,
      reasonCode: FeedbackReasonCode.OUTDATED,
      reason: 'cũ',
    });
    const result = await service.setFeedback(3, ANSWER_ID, {
      rating: FeedbackRating.UP,
      reasonCode: FeedbackReasonCode.OUTDATED,
      reason: 'cũ',
    });
    expect(repo.rows).toHaveLength(1);
    expect(result).toEqual({ rating: 'up', reasonCode: null, reason: null });
  });

  it('rating=null clears the rating', async () => {
    const { service, repo } = setup(answer);
    await service.setFeedback(3, ANSWER_ID, { rating: FeedbackRating.UP });
    const result = await service.setFeedback(3, ANSWER_ID, { rating: null });
    expect(result).toBeNull();
    expect(repo.rows).toHaveLength(0);
  });

  it('refuses a user message', async () => {
    const { service } = setup({ ...answer, _id: QUESTION_ID, role: 'user' });
    await expect(
      service.setFeedback(3, QUESTION_ID, { rating: FeedbackRating.UP }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("refuses someone else's chat", async () => {
    const { service, repo } = setup(answer);
    await expect(
      service.setFeedback(4, ANSWER_ID, { rating: FeedbackRating.DOWN }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.rows).toHaveLength(0);
  });

  it('404s an unknown or malformed message id', async () => {
    const { service } = setup(null);
    await expect(
      service.setFeedback(3, ANSWER_ID, { rating: FeedbackRating.UP }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.setFeedback(3, 'not-an-id', { rating: FeedbackRating.UP }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
