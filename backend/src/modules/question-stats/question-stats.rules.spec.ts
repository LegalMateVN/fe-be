import {
  AskedQuestion,
  GivenAnswer,
  pairQuestions,
  rankPhrases,
  rankRepeated,
} from './question-stats.rules';

const at = (minutes: number) => new Date(2026, 9, 1, 10, minutes);

const asked = (
  sessionId: number,
  content: string,
  minutes = 0,
): AskedQuestion => ({ sessionId, content, createdAt: at(minutes) });

const answered = (
  sessionId: number,
  status: string | null,
  minutes: number,
  practiceArea: string | null = null,
): GivenAnswer => ({
  sessionId,
  status,
  practiceArea,
  createdAt: at(minutes),
});

describe('rankPhrases', () => {
  it('counts a phrase once per conversation, however often it is asked', () => {
    const phrases = rankPhrases(
      [
        asked(1, 'Tranh chấp đất đai giải quyết ở đâu'),
        asked(1, 'Tranh chấp đất đai giải quyết ở đâu'),
        asked(2, 'Tranh chấp đất đai giải quyết ở đâu?'),
      ],
      10,
    );
    // Three questions, two conversations — and the whole expression,
    // not every window of it.
    expect(phrases).toEqual([
      { phrase: 'tranh chấp đất đai giải quyết', count: 2 },
    ]);
  });

  it('ranks by how many conversations use the phrase', () => {
    const phrases = rankPhrases(
      [
        asked(1, 'Hợp đồng lao động thử việc'),
        asked(2, 'Hợp đồng lao động thời vụ'),
        asked(3, 'Ly hôn đơn phương'),
      ],
      5,
    );
    expect(phrases[0]).toEqual({ phrase: 'hợp đồng lao động', count: 2 });
  });

  it('puts one expression back together instead of listing its windows', () => {
    const phrases = rankPhrases(
      [
        asked(1, 'Sổ đỏ đứng tên hai người'),
        asked(2, 'Sổ đỏ đứng tên hai người'),
      ],
      20,
    );
    // Every 1-3 syllable run of this question is counted twice, so they
    // are all windows onto the same phrase and only it is worth a row.
    expect(phrases).toEqual([{ phrase: 'sổ đỏ đứng tên hai người', count: 2 }]);
  });

  it('keeps a short phrase that stands on its own somewhere', () => {
    const phrases = rankPhrases(
      [
        asked(1, 'Sổ đỏ đứng tên hai người'),
        asked(2, 'Sổ đỏ bị mất'),
        asked(3, 'Làm lại sổ đỏ'),
      ],
      20,
    );
    // Three conversations mention "sổ đỏ", only one mentions the longer
    // run, so the short phrase says something of its own.
    expect(phrases.find((phrase) => phrase.phrase === 'sổ đỏ')?.count).toBe(3);
  });

  it('leaves out a phrase only one conversation used', () => {
    expect(
      rankPhrases([asked(1, 'Thủ tục nhận con nuôi trọn gói')], 10),
    ).toEqual([]);
  });

  it('is empty when nothing was asked', () => {
    expect(rankPhrases([], 10)).toEqual([]);
  });
});

describe('rankRepeated', () => {
  it('groups the same question however it was typed, and shows the latest wording', () => {
    const repeated = rankRepeated(
      [
        asked(1, 'Ly hôn đơn phương mất bao lâu?', 0),
        asked(2, 'ly hôn  đơn phương mất bao lâu', 5),
        asked(3, 'Ly hôn đơn phương mất bao lâu!!', 9),
        asked(4, 'Thủ tục nhận con nuôi', 10),
      ],
      5,
    );
    expect(repeated).toEqual([
      { question: 'Ly hôn đơn phương mất bao lâu!!', count: 3 },
    ]);
  });

  it('leaves out a question nobody asked twice', () => {
    expect(rankRepeated([asked(1, 'Thủ tục nhận con nuôi')], 5)).toEqual([]);
  });
});

describe('pairQuestions', () => {
  it('takes the question each answer was written for', () => {
    const paired = pairQuestions(
      [answered(1, 'no_context', 6, 'dan-su')],
      [
        asked(1, 'Câu hỏi đầu', 1),
        asked(1, 'Mẫu đơn khởi kiện đòi nợ', 5),
        // Asked after the answer: belongs to the next turn.
        asked(1, 'Câu hỏi sau', 8),
      ],
    );
    expect(paired).toEqual([
      {
        question: 'Mẫu đơn khởi kiện đòi nợ',
        status: 'no_context',
        practiceArea: 'dan-su',
        askedAt: at(5),
      },
    ]);
  });

  it('never pairs across conversations', () => {
    const paired = pairQuestions(
      [answered(2, 'no_context', 6)],
      [asked(1, 'Câu hỏi của phiên khác', 5)],
    );
    expect(paired).toEqual([]);
  });

  it('leaves out an answer whose question is older than the window read', () => {
    expect(pairQuestions([answered(1, 'error', 2)], [])).toEqual([]);
  });
});
