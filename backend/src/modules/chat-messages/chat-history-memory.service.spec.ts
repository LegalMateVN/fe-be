import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { UserService } from '../user/user.service';
import {
  ChatHistoryMemoryService,
  HistoryMessage,
  lastPairs,
  planHistorySummary,
} from './chat-history-memory.service';
import { ChatMessage } from './schemas/chat-message.schema';

type Row = Record<string, unknown>;

// n question/answer pairs, oldest first: q1, a1, q2, a2…
function pairs(count: number, from = 1): HistoryMessage[] {
  const rows: Row[] = [];
  for (let n = from; n < from + count; n++) {
    rows.push({ _id: `q${n}`, role: 'user', content: `Câu hỏi ${n}` });
    rows.push({
      _id: `a${n}`,
      role: 'assistant',
      content: `Trả lời ${n}`,
      status: 'answered',
    });
  }
  return rows as unknown as HistoryMessage[];
}

const ids = (messages: HistoryMessage[]) =>
  messages.map((message) => String(message._id));

describe('lastPairs', () => {
  it('keeps the last pairs and never starts with an orphan answer', () => {
    const messages = pairs(4).slice(1); // starts with a1
    expect(ids(lastPairs(messages, 3))).toEqual([
      'q2',
      'a2',
      'q3',
      'a3',
      'q4',
      'a4',
    ]);
    expect(ids(lastPairs(messages, 10))[0]).toBe('q2');
    expect(lastPairs([], 3)).toEqual([]);
  });
});

describe('planHistorySummary (window 3 pairs, batches of 2)', () => {
  it('waits until 2 pairs have left the window', () => {
    expect(planHistorySummary(pairs(3), 3, 2)).toBeNull();
    expect(planHistorySummary(pairs(4), 3, 2)).toBeNull();
  });

  it('folds the pairs that left the window, up to the last answer before it', () => {
    const plan = planHistorySummary(pairs(5), 3, 2);
    expect(plan).not.toBeNull();
    expect(ids(plan!.messages)).toEqual(['q1', 'a1', 'q2', 'a2']);
    expect(plan!.upToMessageId).toBe('a2');
  });

  it('catches up everything that left the window after a failed run', () => {
    const plan = planHistorySummary(pairs(7), 3, 2);
    expect(plan!.upToMessageId).toBe('a4');
  });

  it('caps one run so an old session catches up in chunks', () => {
    const plan = planHistorySummary(pairs(30), 3, 2, 10);
    expect(plan!.upToMessageId).toBe('a10');
  });

  it('includes stray messages before the first question and stopped answers', () => {
    const messages = [
      { _id: 'x0', role: 'assistant', content: 'mồ côi' },
      ...pairs(2),
      { _id: 'q3', role: 'user', content: 'hỏi rồi dừng' },
      ...pairs(3, 4),
    ] as unknown as HistoryMessage[];
    const plan = planHistorySummary(messages, 3, 2);
    // Pairs out of the window: (x0,q1,a1), (q2,a2), (q3) — q3 had no answer.
    expect(ids(plan!.messages)).toEqual(['x0', 'q1', 'a1', 'q2', 'a2', 'q3']);
    expect(plan!.upToMessageId).toBe('q3');
  });
});

describe('ChatHistoryMemoryService.summarize', () => {
  const tokenUsage = {
    prompt_tokens: 300,
    answer_tokens: 80,
    thinking_tokens: 0,
    total_tokens: 380,
    embedding_characters: 0,
  };

  function setup(
    messages: HistoryMessage[],
    memory = {
      historySummary: '- Người dùng làm ở công ty X' as string | null,
      summarizedUpToMessageId: 'a0' as string | null,
    },
  ) {
    const findFilters: Row[] = [];
    const model = {
      find: (filter: Row) => {
        findFilters.push(filter);
        const chain = {
          sort: () => chain,
          limit: () => chain,
          exec: () => Promise.resolve([...messages]),
        };
        return chain;
      },
    };
    const chatSessionService = {
      getHistoryMemory: jest.fn().mockResolvedValue(memory),
      saveHistorySummary: jest.fn().mockResolvedValue(true),
      addTokenUsage: jest.fn().mockResolvedValue(undefined),
    };
    const aiService = {
      summarizeHistory: jest.fn().mockResolvedValue({
        summary: '- Tóm tắt mới',
        token_usage: tokenUsage,
      }),
    };
    const userService = {
      recordTokenUsage: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ChatHistoryMemoryService(
      chatSessionService as unknown as ChatSessionService,
      aiService as unknown as AiService,
      userService as unknown as UserService,
      { get: () => undefined } as unknown as ConfigService,
      model as unknown as Model<ChatMessage>,
    );
    return {
      service,
      chatSessionService,
      aiService,
      userService,
      findFilters,
    };
  }

  it('summarizes the turns that left the window and saves the new boundary', async () => {
    const messages = pairs(5);
    (messages[3] as unknown as Row).status = 'error';
    (messages[3] as unknown as Row).content = 'Hệ thống AI đang bận';
    const { service, chatSessionService, aiService, userService, findFilters } =
      setup(messages);

    const saved = await service.summarize(
      7,
      3,
      'Vietnamese',
      GeminiProvider.AI_STUDIO,
    );

    expect(saved).toBe(true);
    expect(findFilters[0]).toEqual({ sessionId: 7, _id: { $gt: 'a0' } });
    // The failed answer (a2) is left out of the turns to summarize.
    expect(aiService.summarizeHistory).toHaveBeenCalledWith(
      '- Người dùng làm ở công ty X',
      [
        { role: 'user', content: 'Câu hỏi 1' },
        { role: 'assistant', content: 'Trả lời 1' },
        { role: 'user', content: 'Câu hỏi 2' },
      ],
      'Vietnamese',
      GeminiProvider.AI_STUDIO,
    );
    // Saved only if the boundary is still the one read above.
    expect(chatSessionService.saveHistorySummary).toHaveBeenCalledWith(
      7,
      '- Tóm tắt mới',
      'a2',
      'a0',
    );
    expect(chatSessionService.addTokenUsage).toHaveBeenCalledWith(7, {
      promptTokens: 300,
      answerTokens: 80,
      thinkingTokens: 0,
      totalTokens: 380,
    });
    expect(userService.recordTokenUsage).toHaveBeenCalledWith(3, 380);
  });

  it('does nothing while fewer than 2 pairs have left the window', async () => {
    const { service, aiService } = setup(pairs(4));

    expect(await service.summarize(7, 3, 'Vietnamese')).toBe(false);
    expect(aiService.summarizeHistory).not.toHaveBeenCalled();
  });

  it('starts from the first message of a session without a summary', async () => {
    const { service, findFilters, chatSessionService } = setup(pairs(5), {
      historySummary: null,
      summarizedUpToMessageId: null,
    });

    await service.summarize(7, 3, 'Vietnamese');

    expect(findFilters[0]).toEqual({ sessionId: 7 });
    expect(chatSessionService.saveHistorySummary).toHaveBeenCalledWith(
      7,
      '- Tóm tắt mới',
      'a2',
      null,
    );
  });

  it('skips a second run for the same session while one is in flight', async () => {
    const { service, aiService } = setup(pairs(5));
    let release!: (value: unknown) => void;
    aiService.summarizeHistory.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );

    const first = service.summarize(7, 3, 'Vietnamese');
    // Let the first run reach the AI call.
    await new Promise((resolve) => setImmediate(resolve));
    expect(await service.summarize(7, 3, 'Vietnamese')).toBe(false);

    release({ summary: '- Tóm tắt mới', token_usage: tokenUsage });
    expect(await first).toBe(true);
    expect(aiService.summarizeHistory).toHaveBeenCalledTimes(1);

    // Once it finished, the next answer can summarize again.
    expect(await service.summarize(7, 3, 'Vietnamese')).toBe(true);
  });

  it('keeps the old summary and charges nothing when another writer won', async () => {
    const { service, chatSessionService, userService } = setup(pairs(5));
    chatSessionService.saveHistorySummary.mockResolvedValueOnce(false);

    expect(await service.summarize(7, 3, 'Vietnamese')).toBe(false);
    expect(chatSessionService.addTokenUsage).not.toHaveBeenCalled();
    expect(userService.recordTokenUsage).not.toHaveBeenCalled();
  });

  it('never throws on the answer path when the AI service fails', async () => {
    const { service, aiService, chatSessionService } = setup(pairs(5));
    aiService.summarizeHistory.mockRejectedValueOnce(new Error('502'));
    const logged = jest
      .spyOn(service['logger'], 'error')
      .mockImplementation(() => undefined);

    expect(() => service.scheduleSummary(7, 3, 'Vietnamese')).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));

    expect(chatSessionService.saveHistorySummary).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('History summary failed for session 7'),
    );
    // The lock is released, so the next answer retries (catch-up).
    expect(await service.summarize(7, 3, 'Vietnamese')).toBe(true);
  });
});

describe('ChatHistoryMemoryService.buildAskHistory', () => {
  // Answers find() like Mongo: newest first, limited.
  function setup(messages: HistoryMessage[], historySummary: string | null) {
    const model = {
      find: () => {
        let limit = Infinity;
        const chain = {
          sort: () => chain,
          limit: (value: number) => {
            limit = value;
            return chain;
          },
          exec: () => Promise.resolve([...messages].reverse().slice(0, limit)),
        };
        return chain;
      },
    };
    const chatSessionService = {
      getHistoryMemory: jest.fn().mockResolvedValue({
        historySummary,
        summarizedUpToMessageId: historySummary ? 'a4' : null,
      }),
    };
    return new ChatHistoryMemoryService(
      chatSessionService as unknown as ChatSessionService,
      {} as AiService,
      {} as UserService,
      { get: () => undefined } as unknown as ConfigService,
      model as unknown as Model<ChatMessage>,
    );
  }

  const contents = (history: { content: string }[]) =>
    history.map((turn) => turn.content);

  it('sends the summary and the recent pairs for an ordinary question', async () => {
    const service = setup(pairs(8), '- Tóm tắt');

    const { history, historySummary } = await service.buildAskHistory(1, false);

    expect(historySummary).toBe('- Tóm tắt');
    expect(contents(history)[0]).toBe('Câu hỏi 5');
  });

  it('sends the whole conversation word for word, without the summary', async () => {
    const service = setup(pairs(8), '- Tóm tắt');

    const { history, historySummary } = await service.buildAskHistory(1, true);

    expect(historySummary).toBeNull();
    expect(history).toHaveLength(16);
    expect(contents(history)[1]).toBe('Trả lời 1');
  });

  it('keeps the summary for the part a very long session leaves out', async () => {
    const service = setup(pairs(25), '- Tóm tắt');

    const { history, historySummary } = await service.buildAskHistory(1, true);

    expect(historySummary).toBe('- Tóm tắt');
    expect(history).toHaveLength(40);
    expect(contents(history)[0]).toBe('Câu hỏi 6');
  });
});
