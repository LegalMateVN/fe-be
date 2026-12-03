import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { Model } from 'mongoose';
import { Readable } from 'stream';
import { Role } from '../../global/globalEnum';
import { formatSseEvent } from '../../global/sse';
import { AiService } from '../ai/ai.service';
import { AssistantDataTokenService } from '../assistant-data/assistant-data-token.service';
import { ChatFeedbackService } from '../chat-feedback/chat-feedback.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { GeminiProviderService } from '../gemini-provider/gemini-provider.service';
import { PracticeAreaService } from '../practice-area/practice-area.service';
import { ThinkingLevelService } from '../thinking-level/thinking-level.service';
import { UserService } from '../user/user.service';
import { ChatAttachmentService } from './chat-attachment.service';
import { ChatHistoryMemoryService } from './chat-history-memory.service';
import {
  ChatMessagesService,
  needsWholeConversation,
} from './chat-messages.service';
import { MessageRole } from './dto/create-message.dto';
import { ChatMessage } from './schemas/chat-message.schema';

type Row = Record<string, unknown>;

// A stand-in for the Mongoose model: `new Model(doc).save()` records the
// document, `find().sort().limit().exec()` returns the session's history.
function fakeMessageModel(history: Row[]) {
  const saved: Row[] = [];
  class FakeMessage {
    constructor(doc: Row) {
      Object.assign(this, doc);
    }

    save() {
      const row = { ...(this as unknown as Row), _id: `m${saved.length + 1}` };
      saved.push(row);
      return Promise.resolve(row);
    }

    static find() {
      const chain = {
        sort: () => chain,
        limit: () => chain,
        exec: () => Promise.resolve([...history]),
      };
      return chain;
    }
  }
  return { model: FakeMessage, saved };
}

function fakeResponse() {
  const events: Row[] = [];
  const res = {
    writableEnded: false,
    write: (chunk: string) => {
      events.push(JSON.parse(chunk.slice('data:'.length)) as Row);
      return true;
    },
    on: () => res,
    off: () => res,
  };
  return { res: res as unknown as Response, events };
}

function aiStream(...events: Row[]): Readable {
  return Readable.from(events.map((event) => formatSseEvent(event)));
}

describe('ChatMessagesService — practice area tagging (step 9)', () => {
  const thinkingLevel = {
    id: 1,
    targetWords: 300,
    maxOutputTokens: 4096,
    styleKey: 'neutral',
    labelVi: 'Vừa',
    labelEn: 'Medium',
  };
  const tokenUsage = {
    prompt_tokens: 10,
    answer_tokens: 5,
    thinking_tokens: 0,
    total_tokens: 15,
    embedding_characters: 0,
  };

  function setup(
    askStream: jest.Mock,
    history: Row[] = [{ role: 'user', content: 'câu hỏi trước' }],
    memory: { historySummary: string | null } = { historySummary: null },
    role: Role = Role.USER,
  ) {
    const { model, saved } = fakeMessageModel(history);
    const chatSessionService = {
      getSessionForUser: jest.fn().mockResolvedValue({}),
      touchSession: jest.fn().mockResolvedValue(undefined),
      addTokenUsage: jest.fn().mockResolvedValue(undefined),
      getHistoryMemory: jest.fn().mockResolvedValue({
        historySummary: memory.historySummary,
        summarizedUpToMessageId: memory.historySummary ? 'm0' : null,
      }),
    } as unknown as ChatSessionService;
    const historyMemory = new ChatHistoryMemoryService(
      chatSessionService,
      {} as AiService,
      {} as UserService,
      { get: () => undefined } as unknown as ConfigService,
      model as unknown as Model<ChatMessage>,
    );
    const scheduleSummary = jest
      .spyOn(historyMemory, 'scheduleSummary')
      .mockImplementation(() => undefined);
    const service = new ChatMessagesService(
      chatSessionService,
      { askStream } as unknown as AiService,
      {
        resolveForRequest: jest.fn().mockResolvedValue(thinkingLevel),
      } as unknown as ThinkingLevelService,
      {
        getCurrentConfig: jest.fn().mockResolvedValue({
          provider: GeminiProvider.AI_STUDIO,
          model: 'gemini-test',
        }),
      } as unknown as GeminiProviderService,
      {} as ChatAttachmentService,
      {
        ensureWithinTokenQuota: jest.fn().mockResolvedValue(undefined),
        recordTokenUsage: jest.fn().mockResolvedValue(undefined),
        findOne: jest
          .fn()
          .mockResolvedValue({ id: 3, name: 'Nguyễn Đức Hùng', role }),
      } as unknown as UserService,
      {
        findActive: jest
          .fn()
          .mockResolvedValue([
            { id: 4, slug: 'dat-dai', name: 'Đất đai', nameEn: 'Land law' },
          ]),
      } as unknown as PracticeAreaService,
      model as unknown as Model<ChatMessage>,
      historyMemory,
      {
        sign: jest.fn(
          (userId: number, signedRole: Role) => `token:${userId}:${signedRole}`,
        ),
      } as unknown as AssistantDataTokenService,
      {
        getMyFeedback: jest.fn().mockResolvedValue(new Map()),
      } as unknown as ChatFeedbackService,
    );
    return { service, saved, scheduleSummary };
  }

  it('sends the active practice areas and keeps the tagged one on a no_context answer', async () => {
    const askStream = jest.fn().mockResolvedValue(
      aiStream(
        { type: 'citations', citations: [] },
        { type: 'chunk', text: 'Tôi không tìm thấy thông tin…' },
        {
          type: 'done',
          status: 'no_context',
          token_usage: tokenUsage,
          language: 'Vietnamese',
          practice_area: 'dat-dai',
          request_id: 'req-abc',
        },
      ),
    );
    const { service, saved } = setup(askStream);
    const { res, events } = fakeResponse();

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'hàng xóm lấn đất nhà tôi' },
      res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    expect(askArgs[8]).toEqual([{ slug: 'dat-dai', name: 'Đất đai' }]);
    const answer = saved.find((row) => row.role === MessageRole.ASSISTANT);
    expect(answer).toMatchObject({
      status: 'no_context',
      practiceArea: 'dat-dai',
      requestId: 'req-abc',
    });
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'message_saved',
        status: 'no_context',
        practiceArea: 'dat-dai',
      }),
    );
  });

  it('stores a clarifying question as status clarify and resends it next turn', async () => {
    const askStream = jest
      .fn()
      .mockResolvedValue(
        aiStream(
          { type: 'citations', citations: [] },
          { type: 'chunk', text: 'Bạn ký hợp đồng lao động loại nào?' },
          { type: 'done', status: 'clarify', token_usage: tokenUsage },
        ),
      );
    const { service, saved } = setup(askStream, [
      {
        role: 'assistant',
        content: 'Bạn ký hợp đồng lao động loại nào?',
        status: 'clarify',
      },
      { role: 'user', content: 'Công ty cho tôi nghỉ việc có đúng không?' },
    ]);
    const { res, events } = fakeResponse();

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'Không xác định thời hạn' },
      res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    expect(askArgs[1]).toContainEqual(
      expect.objectContaining({ role: 'assistant', status: 'clarify' }),
    );
    expect(
      saved.find((row) => row.role === MessageRole.ASSISTANT),
    ).toMatchObject({ status: 'clarify', citations: [] });
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'message_saved', status: 'clarify' }),
    );
  });

  it('resends each past answer status with the history', async () => {
    const askStream = jest
      .fn()
      .mockResolvedValue(
        aiStream(
          { type: 'chunk', text: 'Mình không thể giúp việc đó…' },
          { type: 'done', status: 'unsafe', token_usage: tokenUsage },
        ),
      );
    // find().sort({ createdAt: -1 }) returns newest first.
    const { service } = setup(askStream, [
      { role: 'assistant', content: 'Mình không thể giúp…', status: 'unsafe' },
      { role: 'user', content: 'tôi muốn trả thù', status: null },
    ]);

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'tôi vẫn muốn trả thù' },
      fakeResponse().res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    const history = askArgs[1] as unknown as Row[];
    expect(history).toEqual([
      expect.objectContaining({ role: 'user', status: undefined }),
      expect.objectContaining({ role: 'assistant', status: 'unsafe' }),
    ]);
  });

  it('stores no practice area when the AI service does not send one', async () => {
    const askStream = jest
      .fn()
      .mockResolvedValue(
        aiStream(
          { type: 'chunk', text: 'Theo Điều 1…' },
          { type: 'done', status: 'answered', token_usage: tokenUsage },
        ),
      );
    const { service, saved } = setup(askStream);

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'Điều 1 nói gì' },
      fakeResponse().res,
    );

    expect(
      saved.find((row) => row.role === MessageRole.ASSISTANT),
    ).toMatchObject({
      status: 'answered',
      practiceArea: null,
      lawyers: null,
      bookingDraft: null,
    });
  });

  it('keeps the lawyers a lawyer_info answer names and its booking draft', async () => {
    const askStream = jest.fn().mockResolvedValue(
      aiStream(
        { type: 'status', text: 'Đang tìm luật sư...' },
        { type: 'chunk', text: 'LS. Lý Gia Hân và LS. Nguyễn Minh Tuấn…' },
        {
          type: 'done',
          status: 'lawyer_info',
          token_usage: tokenUsage,
          practice_area: 'dat-dai',
          lawyers: ['han', 'tuan'],
          booking: {
            lawyer_slug: 'tuan',
            lawyer_name: 'Nguyễn Minh Tuấn',
            service_id: 6,
            service_name: 'Hỏi nhanh',
            allows_call: false,
            duration_minutes: 30,
            price: 280000,
            mode: 'scheduled',
            start_at: '2026-11-05T02:00:00.000Z',
            problem_description: 'Hàng xóm lấn đất nhà tôi.',
          },
        },
      ),
    );
    const { service, saved } = setup(askStream);
    const { res, events } = fakeResponse();

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'luật sư đất đai nào giỏi' },
      res,
    );

    expect(
      saved.find((row) => row.role === MessageRole.ASSISTANT),
    ).toMatchObject({
      status: 'lawyer_info',
      lawyers: ['han', 'tuan'],
      bookingDraft: {
        lawyerSlug: 'tuan',
        serviceId: 6,
        mode: 'scheduled',
        startAt: '2026-11-05T02:00:00.000Z',
        problemDescription: 'Hàng xóm lấn đất nhà tôi.',
      },
    });
    expect(
      events.find((event) => event.type === 'message_saved'),
    ).toMatchObject({
      status: 'lawyer_info',
      lawyers: ['han', 'tuan'],
      bookingDraft: { lawyerName: 'Nguyễn Minh Tuấn' },
    });
  });

  it('marks the stand-in answer as an error when the AI service is down', async () => {
    const askStream = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const { service, saved } = setup(askStream);

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'hàng xóm lấn đất nhà tôi' },
      fakeResponse().res,
    );

    expect(
      saved.find((row) => row.role === MessageRole.ASSISTANT),
    ).toMatchObject({ status: 'error' });
  });
  it('sends the rolling summary with the pairs it does not cover yet', async () => {
    const askStream = jest
      .fn()
      .mockResolvedValue(
        aiStream(
          { type: 'chunk', text: 'Bạn được bồi thường 12 triệu…' },
          { type: 'done', status: 'answered', token_usage: tokenUsage },
        ),
      );
    // Newest first, as find().sort({ _id: -1 }) returns them: 5 pairs
    // after the summary boundary, the oldest of them starting with a
    // stray answer.
    const rows: Row[] = [];
    for (let n = 5; n >= 1; n--) {
      rows.push({ _id: `a${n}`, role: 'assistant', content: `Trả lời ${n}` });
      rows.push({ _id: `q${n}`, role: 'user', content: `Câu hỏi ${n}` });
    }
    rows.push({ _id: 'a0', role: 'assistant', content: 'Trả lời mồ côi' });
    const { service, scheduleSummary } = setup(askStream, rows, {
      historySummary: '- Nợ lương 12 triệu từ 01/03/2026',
    });

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'Vậy tôi được bồi thường bao nhiêu?' },
      fakeResponse().res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    const history = askArgs[1] as unknown as Row[];
    // Window (3 pairs) + one pair that may still wait for the summary.
    expect(history.map((turn) => turn.content)).toEqual([
      'Câu hỏi 2',
      'Trả lời 2',
      'Câu hỏi 3',
      'Trả lời 3',
      'Câu hỏi 4',
      'Trả lời 4',
      'Câu hỏi 5',
      'Trả lời 5',
    ]);
    expect(askArgs[9]).toBe('- Nợ lương 12 triệu từ 01/03/2026');
    expect(scheduleSummary).toHaveBeenCalledWith(
      7,
      3,
      'Vietnamese',
      GeminiProvider.AI_STUDIO,
    );
  });

  it('does not summarize after a failed answer', async () => {
    const askStream = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const { service, scheduleSummary } = setup(askStream);

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'hàng xóm lấn đất nhà tôi' },
      fakeResponse().res,
    );

    expect(scheduleSummary).not.toHaveBeenCalled();
  });

  it('sends a client name and role but no data token', async () => {
    const askStream = jest
      .fn()
      .mockResolvedValue(
        aiStream({ type: 'done', status: 'answered', token_usage: tokenUsage }),
      );
    const { service } = setup(askStream);

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'doanh thu tháng này của tôi' },
      fakeResponse().res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    expect(askArgs[10]).toEqual({
      name: 'Nguyễn Đức Hùng',
      persona: 'client',
      dataToken: null,
    });
  });

  it('signs a data token for a lawyer and keeps the cleaned links', async () => {
    const askStream = jest.fn().mockResolvedValue(
      aiStream(
        { type: 'chunk', text: 'Tháng này bạn nhận 2.700.000đ…' },
        {
          type: 'done',
          status: 'staff_data',
          token_usage: tokenUsage,
          links: [
            { label: 'Thu nhập', href: '/lawyer/earnings' },
            { label: 'Lừa đảo', href: 'https://evil.example' },
          ],
        },
      ),
    );
    const { service, saved } = setup(askStream, [], undefined, Role.LAWYER);
    const { res, events } = fakeResponse();

    await service.addMessageStream(
      7,
      3,
      { role: MessageRole.USER, content: 'thu nhập tháng này của tôi' },
      res,
    );

    const askArgs = askStream.mock.calls[0] as Parameters<
      AiService['askStream']
    >;
    expect(askArgs[10]).toEqual({
      name: 'Nguyễn Đức Hùng',
      persona: 'lawyer',
      dataToken: 'token:3:lawyer',
    });
    const links = [{ label: 'Thu nhập', href: '/lawyer/earnings' }];
    expect(
      saved.find((row) => row.role === MessageRole.ASSISTANT),
    ).toMatchObject({ status: 'staff_data', links });
    expect(
      events.find((event) => event.type === 'message_saved'),
    ).toMatchObject({ status: 'staff_data', links });
  });
});

describe('needsWholeConversation', () => {
  it.each([
    'Tóm tắt lại cuộc trò chuyện',
    'tom tat doan chat nay',
    'Dịch câu trả lời đầu tiên sang tiếng Anh',
    'câu trả lời đầu tiên',
    'cau truoc nua co',
    'translate your first answer',
  ])('fetches the whole conversation for "%s"', (content) => {
    expect(needsWholeConversation(content)).toBe(true);
  });

  it.each([
    'Thu nhập tháng này so với tháng trước?',
    'Lần đầu tiên vi phạm nồng độ cồn bị phạt bao nhiêu?',
    'dịch sang tiếng Anh',
  ])('keeps the usual window for "%s"', (content) => {
    expect(needsWholeConversation(content)).toBe(false);
  });
});
