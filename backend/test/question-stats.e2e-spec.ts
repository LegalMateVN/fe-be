import { ConfigModule, ConfigService } from '@nestjs/config';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { join } from 'path';
import { ChatMessage } from 'src/modules/chat-messages/schemas/chat-message.schema';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { QuestionStatsModule } from 'src/modules/question-stats/question-stats.module';
import { QuestionStatsService } from 'src/modules/question-stats/question-stats.service';
import { Role } from 'src/global/globalEnum';
import { ChatSession } from 'src/modules/chat-session/entities/chat-session.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// A chat message as the collection holds it. Written through the driver
// rather than the model because these documents carry their own
// createdAt, which the model's timestamps would overwrite.
interface StoredMessage {
  sessionId: number;
  role: string;
  content: string;
  status?: string | null;
  practiceArea?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// What the admin's popular-question screen counts (README, Admin
// features). The questions themselves are Mongo documents written by the
// AI chat, so this spec writes them straight in and reads the figures
// back out.
//
// It runs against a database of its own (MONGODB_URI plus a suffix) so
// the totals are exactly what it wrote — the local stack's chat history
// would otherwise be mixed in — and drops it at the end. Practice area
// names come from the real Postgres catalog, read-only.
//
//   npm run test:e2e -- question-stats
describe('Question statistics (database)', () => {
  let moduleRef: TestingModule;
  let stats: QuestionStatsService;
  let messages: Model<ChatMessage>;
  let area: PracticeArea;
  let session = 0;

  const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE_MS);

  const write = (message: Omit<StoredMessage, 'updatedAt'>) =>
    messages.collection.insertOne({ ...message, updatedAt: message.createdAt });

  // A question and the answer to it, as one turn of a conversation.
  async function turn(
    sessionId: number,
    question: string,
    answer: { status: string | null; practiceArea?: string | null },
    askedAt = ago(5),
  ): Promise<void> {
    await write({
      sessionId,
      role: 'user',
      content: question,
      createdAt: askedAt,
    });
    await write({
      sessionId,
      role: 'assistant',
      content: 'Câu trả lời',
      status: answer.status,
      practiceArea: answer.practiceArea ?? null,
      createdAt: new Date(askedAt.getTime() + MINUTE_MS),
    });
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            type: 'postgres',
            host: config.getOrThrow<string>('DB_HOST'),
            port: Number(config.getOrThrow<string>('DB_PORT')),
            username: config.getOrThrow<string>('DB_USERNAME'),
            password: config.getOrThrow<string>('DB_PASSWORD'),
            database: config.getOrThrow<string>('DB_NAME'),
            entities: [join(__dirname, '../src/**/*.entity.ts')],
          }),
        }),
        MongooseModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            uri: `${config.getOrThrow<string>('MONGODB_URI')}-question-stats-test`,
          }),
        }),
        QuestionStatsModule,
      ],
    }).compile();

    stats = moduleRef.get(QuestionStatsService);
    messages = moduleRef.get<Model<ChatMessage>>(
      getModelToken(ChatMessage.name),
    );
    await messages.deleteMany({});
    area = await moduleRef.get(DataSource).manager.findOneOrFail(PracticeArea, {
      where: { isActive: true },
      order: { id: 'ASC' },
    });
  });

  afterAll(async () => {
    await messages.db.dropDatabase();
    await moduleRef.close();
  });

  // A real lawyer account with one chat session, removed again at the end
  // (the session goes with the user, ON DELETE CASCADE).
  async function staffSession(): Promise<{
    id: number;
    cleanUp: () => Promise<void>;
  }> {
    const manager = moduleRef.get(DataSource).manager;
    const lawyer = await manager.save(User, {
      name: 'Luật sư Thống Kê',
      email: `question-stats-${Date.now()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1990-01-01'),
      role: Role.LAWYER,
    });
    const chat = await manager.save(ChatSession, {
      user: { id: lawyer.id },
      title: 'Thu nhập',
    });
    return {
      id: chat.id,
      cleanUp: async () => {
        await manager.delete(User, lawyer.id);
      },
    };
  }

  beforeEach(async () => {
    await messages.deleteMany({});
    session = 0;
  });

  it('counts the questions and the conversations they were asked in', async () => {
    await turn((session = 1), 'Hợp đồng thuê nhà có cần công chứng không', {
      status: 'answered',
      practiceArea: area.slug,
    });
    await turn(session, 'Thuê nhà bao lâu thì phải đóng thuế', {
      status: 'answered',
      practiceArea: area.slug,
    });
    await turn(2, 'Thủ tục ly hôn đơn phương', { status: 'no_context' });

    const result = await stats.getStats();
    expect(result.questions).toBe(3);
    expect(result.sessions).toBe(2);
    expect(result.scanned).toBe(3);
  });

  it('reads only the days asked for', async () => {
    await turn(1, 'Câu hỏi hôm nay', { status: 'answered' });
    await turn(
      2,
      'Câu hỏi của tháng trước',
      { status: 'answered' },
      new Date(Date.now() - 40 * DAY_MS),
    );

    await expect(stats.getStats(7)).resolves.toMatchObject({ questions: 1 });
    await expect(stats.getStats()).resolves.toMatchObject({ questions: 2 });
  });

  it('breaks the answers down by status, counting the old ones apart', async () => {
    await turn(1, 'Câu một', { status: 'answered' });
    await turn(2, 'Câu hai', { status: 'no_context' });
    await turn(3, 'Câu ba', { status: 'no_context' });
    // An answer from before the field existed (step 9a).
    await turn(4, 'Câu bốn', { status: null });

    const { answers } = await stats.getStats();
    expect(answers).toEqual([
      { status: 'no_context', count: 2 },
      expect.objectContaining({ count: 1 }),
      expect.objectContaining({ count: 1 }),
    ]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([
      'answered',
      'no_context',
      'unknown',
    ]);
  });

  it('says how many questions of each practice area went unanswered', async () => {
    await turn(1, 'Tranh chấp đất đai', {
      status: 'answered',
      practiceArea: area.slug,
    });
    await turn(2, 'Thừa kế đất không có di chúc', {
      status: 'no_context',
      practiceArea: area.slug,
    });
    // An area the catalog does not have: renamed or removed since.
    await turn(3, 'Câu hỏi cũ', {
      status: 'answered',
      practiceArea: 'khong-con-nua',
    });

    const { areas } = await stats.getStats();
    expect(areas).toEqual([
      {
        slug: area.slug,
        name: area.name,
        nameEn: area.nameEn,
        count: 2,
        unanswered: 1,
      },
      {
        slug: 'khong-con-nua',
        name: null,
        nameEn: null,
        count: 1,
        unanswered: 0,
      },
    ]);
  });

  it('ranks the phrases people use and the questions they repeat', async () => {
    await turn(1, 'Hợp đồng lao động thử việc tối đa bao lâu', {
      status: 'answered',
    });
    await turn(2, 'Hợp đồng lao động thời vụ có được không', {
      status: 'answered',
    });
    await turn(3, 'Thủ tục ly hôn đơn phương', { status: 'answered' });
    await turn(4, 'Thủ tục ly hôn đơn phương?', { status: 'answered' });

    const { phrases, repeated } = await stats.getStats();
    // Both expressions were used in two conversations, and each is
    // listed once — as the whole phrase, not as the windows of it.
    expect(phrases).toContainEqual({
      phrase: 'thủ tục ly hôn đơn phương',
      count: 2,
    });
    expect(phrases).toContainEqual({ phrase: 'hợp đồng lao động', count: 2 });
    expect(phrases.filter((phrase) => phrase.count === 2)).toHaveLength(2);
    expect(repeated).toEqual([
      { question: 'Thủ tục ly hôn đơn phương?', count: 2 },
    ]);
  });

  it('lists what the assistant could not answer, newest first', async () => {
    await turn(1, 'Câu trả lời được', { status: 'answered' }, ago(30));
    await turn(
      2,
      'Mẫu đơn khởi kiện đòi nợ',
      { status: 'no_context', practiceArea: area.slug },
      ago(20),
    );
    await turn(3, 'Hôm nay trời thế nào', { status: 'out_of_scope' }, ago(10));

    const unanswered = await stats.getUnanswered();
    expect(unanswered).toEqual([
      expect.objectContaining({
        question: 'Hôm nay trời thế nào',
        status: 'out_of_scope',
        areaSlug: null,
        areaName: null,
      }),
      expect.objectContaining({
        question: 'Mẫu đơn khởi kiện đòi nợ',
        status: 'no_context',
        areaSlug: area.slug,
        areaName: area.name,
      }),
    ]);
  });

  it('pairs an answer with the question of its own turn', async () => {
    const start = ago(30);
    await write({
      sessionId: 1,
      role: 'user',
      content: 'Câu hỏi đầu tiên',
      createdAt: start,
    });
    await write({
      sessionId: 1,
      role: 'assistant',
      content: 'Trả lời được',
      status: 'answered',
      createdAt: new Date(start.getTime() + MINUTE_MS),
    });
    await write({
      sessionId: 1,
      role: 'user',
      content: 'Còn thừa kế thế chấp thì sao',
      createdAt: new Date(start.getTime() + 2 * MINUTE_MS),
    });
    await write({
      sessionId: 1,
      role: 'assistant',
      content: 'Không tìm thấy',
      status: 'no_context',
      createdAt: new Date(start.getTime() + 3 * MINUTE_MS),
    });

    const unanswered = await stats.getUnanswered();
    expect(unanswered).toHaveLength(1);
    expect(unanswered[0].question).toBe('Còn thừa kế thế chấp thì sao');
  });

  it('has something to say about an empty range', async () => {
    const result = await stats.getStats(1);
    expect(result).toMatchObject({
      questions: 0,
      sessions: 0,
      answers: [],
      areas: [],
      phrases: [],
      repeated: [],
      scanned: 0,
    });
    await expect(stats.getUnanswered(1)).resolves.toEqual([]);
  });

  it("leaves out a lawyer's questions about their own data", async () => {
    const staff = await staffSession();
    try {
      await turn(staff.id, 'Thu nhập tháng này của tôi là bao nhiêu', {
        status: 'staff_data',
      });
      await turn(staff.id, 'Mức phạt vượt đèn đỏ', { status: 'no_context' });
      await turn(-1, 'Thủ tục ly hôn đơn phương', { status: 'no_context' });

      const result = await stats.getStats();
      expect(result.questions).toBe(1);
      expect(result.answers).toEqual([{ status: 'no_context', count: 1 }]);
      const unanswered = await stats.getUnanswered();
      expect(unanswered.map((row) => row.question)).toEqual([
        'Thủ tục ly hôn đơn phương',
      ]);
    } finally {
      await staff.cleanUp();
    }
  });
});
