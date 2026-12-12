import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

// Test setup that the API can't do: moving a consultation in time (its
// start belongs to the backend's every-minute cron, and waiting for it
// would make a spec slow and flaky) and writing AI chat messages (which
// would otherwise need the AI service running). Uses the backend's own pg
// and mongodb drivers and backend/.env, so it needs the local stack's
// databases reachable from this machine (as when running natively or with
// the Docker ports published).

interface PgClient {
  connect(): Promise<void>;
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number | null }>;
  end(): Promise<void>;
}

const backendDir = join(__dirname, "..", "..", "backend");

function envFile(): Record<string, string> {
  return Object.fromEntries(
    readFileSync(join(backendDir, ".env"), "utf8")
      .split("\n")
      .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
      .filter((match): match is RegExpMatchArray => match !== null)
      .map(([, key, value]) => [key, value.replace(/^["']|["']$/g, "")]),
  );
}

function databaseConfig() {
  const env = envFile();
  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  };
}

function mongoUri(): string {
  const uri = envFile().MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing from backend/.env");
  return uri;
}

async function withDatabase<T>(run: (client: PgClient) => Promise<T>): Promise<T> {
  const { Client } = createRequire(join(backendDir, "package.json"))("pg") as {
    Client: new (config: ReturnType<typeof databaseConfig>) => PgClient;
  };
  const client = new Client(databaseConfig());
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

// An accepted (confirmed) consultation, as the cron leaves it once its
// hour has passed: in progress, and already over, so the lawyer can send
// the outcome that completes it.
export async function startConsultationInThePast(slug: string): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'in_progress',
           "startAt" = now() - interval '2 hours',
           "endAt" = now() - interval '1 hour'
       WHERE "slug" = $1 AND "status" = 'confirmed'`,
      [slug],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not confirmed`);
  });
}

// An accepted consultation moved to right now: in progress and still
// running, so the two sides may chat and the no-show check (which only
// looks at consultations whose time is up) leaves it alone.
export async function startConsultationNow(slug: string): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'in_progress',
           "startAt" = now() - interval '5 minutes',
           "endAt" = now() + interval '55 minutes'
       WHERE "slug" = $1 AND "status" = 'confirmed'`,
      [slug],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not confirmed`);
  });
}

// An accepted consultation moved into progress, started `startedMinutesAgo`
// and lasting `minutes` (so possibly already over): for setups that need a
// time of their own, clear of the lawyer's other live consultations.
export async function startConsultationAt(
  slug: string,
  startedMinutesAgo: number,
  minutes: number,
): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'in_progress',
           "startAt" = now() - ($2::int * interval '1 minute'),
           "endAt" = now() - (($2::int - $3::int) * interval '1 minute')
       WHERE "slug" = $1 AND "status" = 'confirmed'`,
      [slug, startedMinutesAgo, minutes],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not confirmed`);
  });
}

// An accepted consultation whose start is `minutes` away, so the chat room
// is inside (or outside) the joinEarlyMinutes window of §1 without the
// test having to wait for the clock.
export async function confirmConsultationStartingIn(
  slug: string,
  minutes: number,
): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'confirmed',
           "startAt" = now() + ($2::int * interval '1 minute'),
           "endAt" = now() + (($2::int + 60) * interval '1 minute')
       WHERE "slug" = $1`,
      [slug, minutes],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} not found`);
  });
}

// An accepted consultation moved into progress, started `minutesAgo`
// minutes ago and running for another hour: for the minutes after the
// start in which an absent lawyer is warned and the client may cancel
// (phase2-data-model.md §4, "Vắng mặt").
export async function startConsultationMinutesAgo(
  slug: string,
  minutesAgo: number,
): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'in_progress',
           "startAt" = now() - ($2::int * interval '1 minute'),
           "endAt" = now() + interval '1 hour'
       WHERE "slug" = $1 AND "status" IN ('confirmed', 'in_progress')`,
      [slug, minutesAgo],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not accepted`);
  });
}

// A consultation in progress whose time ran out `secondsAgo` seconds ago,
// keeping the joins its room recorded: for the few minutes after the end
// while the room still counts down, and its closing (backend
// roomGraceMinutes, 5 by default; phase2-data-model.md §4 "Kết thúc").
export async function endConsultationSecondsAgo(
  slug: string,
  secondsAgo: number,
): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "startAt" = now() - (($2::int + 3600) * interval '1 second'),
           "endAt" = now() - ($2::int * interval '1 second')
       WHERE "slug" = $1 AND "status" = 'in_progress'`,
      [slug, secondsAgo],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not in progress`);
  });
}

// A consultation in progress whose time ran out an hour ago, with no
// outcome sent: its room has closed and it waits for the outcome
// (awaiting_summary, where the cron would have moved it) — what the
// admin's overdue queue is for. Unlike startConsultationInThePast it keeps
// the joins the room recorded while it ran, so the no-show run leaves it
// to the admin.
export async function runOutConsultation(slug: string): Promise<void> {
  await withDatabase(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE "Consultations"
       SET "status" = 'awaiting_summary',
           "startAt" = now() - interval '2 hours',
           "endAt" = now() - interval '1 hour'
       WHERE "slug" = $1 AND "status" IN ('in_progress', 'awaiting_summary')`,
      [slug],
    );
    if (rowCount !== 1) throw new Error(`Consultation ${slug} is not in progress`);
  });
}


// One AI chat message as the collection holds it
// (backend chat-message.schema.ts). `sessionId` is a number the spec
// picks; the question statistics never join it to Postgres.
export interface AiChatMessage {
  sessionId: number;
  role: "user" | "assistant";
  content: string;
  status?: string | null;
  practiceArea?: string | null;
  createdAt: Date;
}

interface ChatCollection {
  insertMany(docs: Record<string, unknown>[]): Promise<unknown>;
  deleteMany(filter: Record<string, unknown>): Promise<unknown>;
}

// Through mongoose, which is the backend's own dependency — the mongodb
// driver underneath it is not installed at the top level.
async function withChatMessages<T>(
  run: (collection: ChatCollection) => Promise<T>,
): Promise<T> {
  const mongoose = createRequire(join(backendDir, "package.json"))(
    "mongoose",
  ) as {
    createConnection(uri: string): {
      asPromise(): Promise<{
        collection(name: string): ChatCollection;
        close(): Promise<void>;
      }>;
    };
  };
  const connection = await mongoose.createConnection(mongoUri()).asPromise();
  try {
    return await run(connection.collection("chatmessages"));
  } finally {
    await connection.close();
  }
}

// Questions and answers as the AI chat would have stored them, for the
// admin's popular-question screen.
export async function seedAiChat(messages: AiChatMessage[]): Promise<void> {
  await withChatMessages(async (collection) => {
    await collection.insertMany(
      messages.map((message) => ({
        status: null,
        practiceArea: null,
        ...message,
        updatedAt: message.createdAt,
      })),
    );
  });
}

export async function removeAiChat(sessionIds: number[]): Promise<void> {
  await withChatMessages(async (collection) => {
    await collection.deleteMany({ sessionId: { $in: sessionIds } });
  });
}

// A payout batch holding these requests, as "pay all via PayOS" would leave
// it, without sending anything to PayOS (accountant-voucher.md § A4). The
// local stack runs with PayOS payouts off, so this is how the batch pages
// get something to show. Returns the batch's id.
export async function makePayoutBatch(
  code: string,
  createdByEmail: string,
  withdrawalIds: number[],
): Promise<number> {
  return withDatabase(async (client) => {
    const inserted = (await client.query(
      `INSERT INTO "PayoutBatches"
         ("code", "method", "status", "itemCount", "totalAmount",
          "createdById", "confirmedById", "confirmedAt")
       SELECT $1, 'payos', 'confirmed', $3::int,
              (SELECT COALESCE(SUM("amount"), 0) FROM "WithdrawalRequests" WHERE "id" = ANY($4::int[])),
              u."id", u."id", now()
         FROM "Users" u WHERE u."email" = $2
       RETURNING "id"`,
      [code, createdByEmail, withdrawalIds.length, withdrawalIds],
    )) as unknown as { rows: { id: number }[] };
    const batchId = inserted.rows[0].id;
    await client.query(
      `UPDATE "WithdrawalRequests"
          SET "payoutBatchId" = $1, "payoutMethod" = 'payos'
        WHERE "id" = ANY($2::int[])`,
      [batchId, withdrawalIds],
    );
    return batchId;
  });
}

export async function removePayoutBatch(batchId: number): Promise<void> {
  await withDatabase(async (client) => {
    await client.query(
      `UPDATE "WithdrawalRequests" SET "payoutBatchId" = NULL WHERE "payoutBatchId" = $1`,
      [batchId],
    );
    await client.query(`DELETE FROM "PayoutBatches" WHERE "id" = $1`, [
      batchId,
    ]);
  });
}

// Voucher campaigns a spec made, by their code prefix (accountant-voucher.md
// § B3): they point at the seeded admin, so nothing else deletes them.
export async function removeVoucherCampaigns(codePrefix: string): Promise<void> {
  await withDatabase(async (client) => {
    await client.query(`DELETE FROM "VoucherCampaigns" WHERE "code" LIKE $1`, [
      `${codePrefix}%`,
    ]);
  });
}

// The new-lawyer fee (accountant-voucher.md § B8 L1) taken back from a
// lawyer the run just approved, so specs that count on the standard fee
// keep it whatever the local settings say. The welcome notice the cron may
// already have sent goes too, so it never counts as an unread notification.
// The UPDATE waits for a cron run that holds the row, so its notice is
// committed before the DELETE looks.
export async function clearNewLawyerFee(profileId: number): Promise<void> {
  await withDatabase(async (client) => {
    await client.query(
      `UPDATE "LawyerProfiles"
       SET "newLawyerFeePercent" = NULL,
           "newLawyerFeeEndsAt" = NULL,
           "newLawyerFeeStartedSentAt" = NULL,
           "newLawyerFeeEndingSentAt" = NULL,
           "newLawyerFeeEndedSentAt" = NULL
       WHERE "id" = $1`,
      [profileId],
    );
    await client.query(
      `DELETE FROM "Notifications"
       WHERE "userId" = (SELECT "userId" FROM "LawyerProfiles" WHERE "id" = $1)
         AND "type" LIKE 'new_lawyer_fee_%'`,
      [profileId],
    );
  });
}

// A running voucher campaign (accountant-voucher.md § B3) made straight in
// the database: approving one through the pages needs money in the
// promotion fund, which promotion.spec.ts covers. It points at the seeded
// admin; removeVoucherHandouts + removeVoucherCampaigns take it away.
export async function makeRunningVoucherCampaign(
  code: string,
  name: string,
): Promise<number> {
  return withDatabase(async (client) => {
    const { rows } = (await client.query(
      `INSERT INTO "VoucherCampaigns"
         ("name", "code", "discountType", "discountValue", "quota", "budget",
          "startsAt", "endsAt", "status", "createdById", "approvedAt")
       SELECT $1, $2, 'fixed', 50000, 10, 500000,
              now() - interval '1 hour', now() + interval '7 days', 'active',
              u."id", now()
         FROM "Users" u
        WHERE u."role" = 'admin' AND u."isActive"
        ORDER BY u."id" LIMIT 1
       RETURNING "id"`,
      [name, code],
    )) as unknown as { rows: { id: number }[] };
    return rows[0].id;
  });
}

// The bells of vouchers handed out from campaigns with this code prefix, so
// the shared client's unread count is as other specs expect. The vouchers
// themselves go with their campaigns (CASCADE).
export async function removeVoucherHandouts(codePrefix: string): Promise<void> {
  await withDatabase(async (client) => {
    await client.query(
      `DELETE FROM "Notifications"
        WHERE "type" = 'voucher_granted'
          AND ("data"->>'campaignId')::int IN (
            SELECT "id" FROM "VoucherCampaigns" WHERE "code" LIKE $1)`,
      [`${codePrefix}%`],
    );
  });
}
