import { BadRequestException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import {
  VoucherCampaignDto,
  VoucherCampaignQueryDto,
} from 'src/modules/promotion/dto/promotion.dto';
import { PromotionFunding } from 'src/modules/promotion/entities/promotion-funding.entity';
import { VoucherCampaign } from 'src/modules/promotion/entities/voucher-campaign.entity';
import {
  PromotionFundingStatus,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from 'src/modules/promotion/enums/promotion.enums';
import { PromotionFundService } from 'src/modules/promotion/promotion-fund.service';
import { PromotionModule } from 'src/modules/promotion/promotion.module';
import { VoucherCampaignService } from 'src/modules/promotion/voucher-campaign.service';
import {
  PaymentProvider,
  TopupStatus,
} from 'src/modules/topup/enums/topup.enums';
import { PayosGateway } from 'src/modules/topup/gateways/payos.gateway';
import { TopupService } from 'src/modules/topup/topup.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { WalletTransactionType } from 'src/modules/wallet/enums/wallet.enums';
import { DataSource, In } from 'typeorm';
import { ScriptedGateway } from './scripted-gateway';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

// The promotion fund and voucher campaigns (accountant-voucher.md § B2–B4,
// V1) against the real database, with PayOS scripted so no real money
// moves. What matters:
// - money only enters the fund once, however PayOS's answer arrives, and
//   §6's invariant still holds (money from outside counts like a top-up);
// - a campaign is only approved against money the fund holds and no other
//   campaign has been promised — also when two are approved at once;
// - a campaign's budget and quota can't be overrun (consumeBudget).
//
//   npm run test:e2e -- promotion
describe('Promotion fund and voucher campaigns (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let fund: PromotionFundService;
  let campaigns: VoucherCampaignService;
  let topups: TopupService;
  let finance: FinanceService;
  const gateway = new ScriptedGateway();
  const userIds: number[] = [];
  let accountantId: number;
  let adminId: number;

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
        PromotionModule,
        FinanceModule,
      ],
    })
      .overrideProvider(PayosGateway)
      .useValue(gateway)
      .compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
    systemWallets = await snapshotSystemWallets(dataSource);
    fund = moduleRef.get(PromotionFundService);
    campaigns = moduleRef.get(VoucherCampaignService);
    topups = moduleRef.get(TopupService);
    finance = moduleRef.get(FinanceService);
    // Inactive, so the one-active-accountant index (migration 067) doesn't
    // trip over the real e2e accountant; roles are the controller's job.
    accountantId = await newUser(Role.ACCOUNTANT);
    adminId = await newUser(Role.ADMIN);
    // Whatever earlier runs left running would count against the fund.
    await dataSource.manager.update(
      VoucherCampaign,
      { status: VoucherCampaignStatus.ACTIVE },
      { status: VoucherCampaignStatus.ENDED, endedAt: new Date() },
    );
  });

  beforeEach(() => {
    gateway.configured = true;
    gateway.failCreate = false;
    gateway.states.clear();
    gateway.cancelled.length = 0;
  });

  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      await manager.delete(VoucherCampaign, { createdById: In(userIds) });
      const fundings = await manager.findBy(PromotionFunding, {
        createdById: In(userIds),
      });
      await manager.delete(WalletTransaction, {
        refType: 'promotion_funding',
        refId: In(fundings.map((funding) => funding.id)),
      });
      await manager.delete(WalletTransaction, {
        createdById: In(userIds),
        refType: 'promotion_return',
      });
      await manager.delete(PromotionFunding, { createdById: In(userIds) });
      await manager.delete(Notification, { userId: In(userIds) });
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: role === Role.ACCOUNTANT ? 'Kế toán thử' : 'Quản trị thử',
      email: `promotion-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
      isActive: role !== Role.ACCOUNTANT,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  async function drift(): Promise<number> {
    const summary = await finance.getSummary();
    return summary.walletsTotal - summary.expectedTotal;
  }

  // Puts `amount` into the fund the simplest way (a recorded transfer).
  async function topUpFund(amount: number) {
    return fund.recordManualFunding(accountantId, {
      amount,
      bankReference: `FT-TEST-${Date.now()}`,
    });
  }

  // Makes the free part of the fund exactly `amount` more than what is
  // promised, whatever earlier suites left in it.
  async function freeExactly(amount: number) {
    const { free } = await fund.getSummary();
    if (free < amount) await topUpFund(amount - free);
    else if (free > amount) {
      await fund.returnToRevenue(accountantId, { amount: free - amount });
    }
    expect((await fund.getSummary()).free).toBe(amount);
  }

  function campaign(overrides: Partial<VoucherCampaignDto> = {}) {
    return Object.assign(new VoucherCampaignDto(), {
      name: 'Giảm 50.000đ cho lần tư vấn đầu',
      discountType: VoucherDiscountType.FIXED,
      discountValue: 50_000,
      quota: 40,
      budget: 2_000_000,
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 7 * 86_400_000),
      ...overrides,
    });
  }

  async function submitted(overrides: Partial<VoucherCampaignDto> = {}) {
    const draft = await campaigns.create(adminId, campaign(overrides));
    return campaigns.submit(draft.id, adminId);
  }

  // ── The fund ───────────────────────────────────────────────────────────

  it('records a bank transfer into the fund, as money from outside', async () => {
    const before = await fund.getSummary();
    const driftBefore = await drift();

    const funding = await topUpFund(5_000_000);

    expect(funding.status).toBe(PromotionFundingStatus.PAID);
    const after = await fund.getSummary();
    expect(after.balance).toBe(before.balance + 5_000_000);
    expect(after.totalFunded).toBe(before.totalFunded + 5_000_000);
    // Money in from outside counts like a top-up in §6's invariant.
    expect(await drift()).toBe(driftBefore);
    const [row] = (await fund.findLedger({ page: 1, limit: 1 } as never)).items;
    expect(row.type).toBe(WalletTransactionType.PROMOTION_FUNDING);
    expect(row.note).toContain('FT-TEST-');
    expect(row.createdByName).toBe('Kế toán thử');
  });

  it('credits a PayOS funding once, whichever answer comes first', async () => {
    const driftBefore = await drift();
    const { balance } = await fund.getSummary();
    const funding = await fund.fundThroughPayos(accountantId, {
      amount: 1_000_000,
    });
    expect(funding.status).toBe(PromotionFundingStatus.PENDING);
    expect(funding.checkoutUrl).toContain(String(funding.orderCode));
    expect((await fund.getSummary()).balance).toBe(balance);

    gateway.states.set(funding.orderCode!, { status: TopupStatus.PAID });
    // The webhook (through the top-ups' URL), the result page and the cron.
    await topups.handleNotification(PaymentProvider.PAYOS, {
      orderCode: funding.orderCode,
      sig: 'genuine',
    });
    await fund.findFunding(funding.orderCode!);
    await fund.reconcilePending();

    expect((await fund.findFunding(funding.orderCode!)).status).toBe(
      PromotionFundingStatus.PAID,
    );
    expect((await fund.getSummary()).balance).toBe(balance + 1_000_000);
    expect(await drift()).toBe(driftBefore);
    // The accountant (and the admin) hear about it.
    expect(
      await dataSource.manager.countBy(Notification, {
        userId: adminId,
        type: NotificationType.PROMOTION_FUNDED,
      }),
    ).toBe(1);
  });

  it('never credits a PayOS payment of another amount', async () => {
    const { balance } = await fund.getSummary();
    const funding = await fund.fundThroughPayos(accountantId, {
      amount: 2_000_000,
    });
    gateway.states.set(funding.orderCode!, {
      status: TopupStatus.PAID,
      paidAmount: 2_000,
    });
    expect((await fund.findFunding(funding.orderCode!)).status).toBe(
      PromotionFundingStatus.FAILED,
    );
    expect((await fund.getSummary()).balance).toBe(balance);
  });

  it('cancels an unpaid PayOS funding, but keeps one already paid', async () => {
    const unpaid = await fund.fundThroughPayos(accountantId, {
      amount: 300_000,
    });
    expect(
      (await fund.cancelPayosFunding(unpaid.orderCode!, accountantId)).status,
    ).toBe(PromotionFundingStatus.CANCELLED);
    expect(gateway.cancelled).toContain(unpaid.orderCode);

    const paid = await fund.fundThroughPayos(accountantId, {
      amount: 300_000,
    });
    gateway.states.set(paid.orderCode!, { status: TopupStatus.PAID });
    expect(
      (await fund.cancelPayosFunding(paid.orderCode!, accountantId)).status,
    ).toBe(PromotionFundingStatus.PAID);
  });

  it('moves money between revenue and the fund, only what is free', async () => {
    await freeExactly(1_000_000);
    const driftBefore = await drift();

    // Back to revenue, then into the fund again: both stay inside.
    await fund.returnToRevenue(accountantId, { amount: 400_000 });
    expect((await fund.getSummary()).free).toBe(600_000);
    const fromRevenue = await fund.fundFromRevenue(accountantId, {
      amount: 400_000,
      note: 'Từ phí tháng 12',
    });
    expect(fromRevenue.status).toBe(PromotionFundingStatus.PAID);
    expect((await fund.getSummary()).free).toBe(1_000_000);
    expect(await drift()).toBe(driftBefore);

    await expect(
      fund.returnToRevenue(accountantId, { amount: 1_000_001 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses to take more from revenue than it holds', async () => {
    const revenue = (await finance.getSummary()).platformRevenue;
    await expect(
      fund.fundFromRevenue(accountantId, { amount: revenue + 1 }),
    ).rejects.toThrow(BadRequestException);
    // Nothing half-made: the funding row went with the transaction.
    expect(
      await dataSource.manager.countBy(PromotionFunding, {
        createdById: accountantId,
        amount: revenue + 1,
      }),
    ).toBe(0);
  });

  // ── Campaigns ──────────────────────────────────────────────────────────

  it('goes from draft to running, told to the accountant and back to the admin', async () => {
    await freeExactly(3_000_000);
    const draft = await campaigns.create(
      adminId,
      campaign({ code: ' legal50k ' }),
    );
    expect(draft.status).toBe(VoucherCampaignStatus.DRAFT);
    expect(draft.code).toBe('LEGAL50K');

    await campaigns.submit(draft.id, adminId);
    expect(
      await dataSource.manager.countBy(Notification, {
        userId: adminId,
        type: NotificationType.VOUCHER_CAMPAIGN_SUBMITTED,
      }),
    ).toBe(1);

    const approved = await campaigns.approve(draft.id, accountantId);
    expect(approved.status).toBe(VoucherCampaignStatus.ACTIVE);
    expect(approved.approvedByName).toBe('Kế toán thử');
    // Its budget is promised now: the free part shrank, the balance didn't.
    const summary = await fund.getSummary();
    expect(summary.free).toBe(1_000_000);
    expect(summary.committed).toBeGreaterThanOrEqual(2_000_000);

    // What it hasn't spent comes back free when it ends.
    await campaigns.end(draft.id, accountantId);
    expect((await fund.getSummary()).free).toBe(3_000_000);
  });

  it('is only approved against money no other campaign was promised', async () => {
    await freeExactly(1_500_000);
    const tooBig = await submitted({ budget: 2_000_000 });
    await expect(campaigns.approve(tooBig.id, accountantId)).rejects.toThrow(
      /1\.500\.000đ/,
    );
    expect((await campaigns.findOne(tooBig.id)).status).toBe(
      VoucherCampaignStatus.PENDING_APPROVAL,
    );

    // Two approved at the same moment, each fitting alone: only one wins.
    const first = await submitted({ budget: 1_000_000 });
    const second = await submitted({ budget: 1_000_000 });
    const results = await Promise.allSettled([
      campaigns.approve(first.id, accountantId),
      campaigns.approve(second.id, accountantId),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await fund.getSummary()).free).toBe(500_000);

    for (const done of [first, second]) {
      const current = await campaigns.findOne(done.id);
      if (current.status === VoucherCampaignStatus.ACTIVE) {
        await campaigns.end(done.id, accountantId);
      }
    }
  });

  it('goes back to the admin with a reason, and can be sent again', async () => {
    const pending = await submitted();
    const rejected = await campaigns.reject(
      pending.id,
      accountantId,
      'Ngân sách quá lớn so với quỹ',
    );
    expect(rejected.status).toBe(VoucherCampaignStatus.REJECTED);
    expect(rejected.rejectReason).toBe('Ngân sách quá lớn so với quỹ');
    // The accountant can't approve it now; the admin edits it.
    await expect(campaigns.approve(pending.id, accountantId)).rejects.toThrow(
      BadRequestException,
    );
    const edited = await campaigns.update(
      pending.id,
      campaign({ budget: 500_000 }),
      adminId,
    );
    expect(edited.status).toBe(VoucherCampaignStatus.DRAFT);
    expect(
      (await campaigns.submit(pending.id, adminId)).rejectReason,
    ).toBeNull();
  });

  it('lists campaigns waiting for the accountant first, with names', async () => {
    const waiting = await submitted();
    await campaigns.create(adminId, campaign());
    const { items } = await campaigns.findAll(
      Object.assign(new VoucherCampaignQueryDto(), { page: 1, limit: 50 }),
    );
    const ranks = items.map((item) =>
      [
        VoucherCampaignStatus.PENDING_APPROVAL,
        VoucherCampaignStatus.ACTIVE,
        VoucherCampaignStatus.DRAFT,
        VoucherCampaignStatus.REJECTED,
        VoucherCampaignStatus.ENDED,
      ].indexOf(item.status),
    );
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    const listed = items.find((item) => item.id === waiting.id)!;
    expect(listed.createdByName).toBe('Quản trị thử');
    await campaigns.reject(waiting.id, accountantId, 'Dọn dữ liệu');
  });

  it('refuses a discount above 50%, a taken code and a running campaign edited', async () => {
    await expect(
      campaigns.create(
        adminId,
        campaign({
          discountType: VoucherDiscountType.PERCENT,
          discountValue: 51,
        }),
      ),
    ).rejects.toThrow(BadRequestException);

    const code = `T${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
    await campaigns.create(adminId, campaign({ code }));
    await expect(
      campaigns.create(adminId, campaign({ code: code.toLowerCase() })),
    ).rejects.toThrow(BadRequestException);

    await freeExactly(2_000_000);
    const running = await submitted();
    await campaigns.approve(running.id, accountantId);
    await expect(
      campaigns.update(running.id, campaign(), adminId),
    ).rejects.toThrow(BadRequestException);
    await campaigns.end(running.id, accountantId);
  });

  // ── For V3: the budget and the quota ───────────────────────────────────

  it('never lets a campaign spend past its quota or budget', async () => {
    await freeExactly(150_000);
    const small = await submitted({ quota: 2, budget: 150_000 });
    await campaigns.approve(small.id, accountantId);
    const spend = (discount: number) =>
      dataSource.transaction((manager) =>
        campaigns.consumeBudget(manager, small.id, discount),
      );

    // Two hires at once for the last places: the UPDATE lets both through
    // only while they fit.
    await Promise.all([spend(50_000), spend(50_000)]);
    await expect(spend(50_000)).rejects.toThrow(BadRequestException);
    let state = await campaigns.findOne(small.id);
    expect(state.usedCount).toBe(2);
    expect(state.spentAmount).toBe(100_000);

    // A refunded consultation gives its place and its money back…
    await dataSource.transaction((manager) =>
      campaigns.releaseBudget(manager, small.id, 50_000),
    );
    // … but the budget still caps what one more voucher may take (50.000đ
    // spent of 150.000đ: one đồng over is refused).
    await expect(spend(100_001)).rejects.toThrow(BadRequestException);
    await spend(50_000);
    state = await campaigns.findOne(small.id);
    expect(state.usedCount).toBe(2);
    expect(state.spentAmount).toBe(100_000);
    await campaigns.end(small.id, accountantId);
    await expect(spend(1_000)).rejects.toThrow(BadRequestException);
  });

  it('ends campaigns whose time is up or whose quota is used', async () => {
    await freeExactly(1_000_000);
    const running = await submitted({ budget: 500_000 });
    await campaigns.approve(running.id, accountantId);
    await dataSource.manager.update(VoucherCampaign, running.id, {
      endsAt: new Date(Date.now() - 1_000),
      startsAt: new Date(Date.now() - 60_000),
    });

    expect(await campaigns.endFinished()).toBeGreaterThanOrEqual(1);
    const ended = await campaigns.findOne(running.id);
    expect(ended.status).toBe(VoucherCampaignStatus.ENDED);
    expect(ended.endedById).toBeNull();
    expect((await fund.getSummary()).free).toBe(1_000_000);
  });
});
