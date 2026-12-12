import { BadRequestException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
import { PromotionFunding } from 'src/modules/promotion/entities/promotion-funding.entity';
import { UserVoucher } from 'src/modules/promotion/entities/user-voucher.entity';
import { VoucherCampaign } from 'src/modules/promotion/entities/voucher-campaign.entity';
import {
  VoucherCampaignStatus,
  VoucherDiscountType,
} from 'src/modules/promotion/enums/promotion.enums';
import { UserVoucherSource } from 'src/modules/promotion/enums/user-voucher.enums';
import { PromotionFundService } from 'src/modules/promotion/promotion-fund.service';
import { TopupOrder } from 'src/modules/topup/entities/topup-order.entity';
import {
  PaymentProvider,
  TopupStatus,
} from 'src/modules/topup/enums/topup.enums';
import { PAYMENT_GATEWAYS } from 'src/modules/topup/gateways/payment-gateway';
import { TopupModule } from 'src/modules/topup/topup.module';
import { TopupService } from 'src/modules/topup/topup.service';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { BankAccountService } from 'src/modules/withdrawal/bank-account.service';
import { BankAccount } from 'src/modules/withdrawal/entities/bank-account.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from 'src/modules/withdrawal/enums/withdrawal.enums';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { WithdrawalService } from 'src/modules/withdrawal/withdrawal.service';
import { DataSource, In } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
} from './consultation-fixtures';
import { ScriptedGateway } from './scripted-gateway';

const TOPUP = 1_000_000;
// PRICE at the default 10% fee (phase2-data-model.md §6's worked example).
const FEE = PRICE / 10;
const EARNING = PRICE - FEE;

// The seam between the three money modules, end to end: a top-up, a
// booking, the lawyer's earning, the dispute window, a payout. Every piece
// has its own spec (topup, consultation-lifecycle, withdrawal); what is
// only testable here is that money handed from one to the next arrives
// intact, and that §6's invariant still holds at the end — the lawyer's
// earning in particular, which reaches a bank account only after passing
// through all three.
//
//   npm run test:e2e -- money-loop
describe('The money loop (database)', () => {
  const gateway = new ScriptedGateway();
  const fixtures = new ConsultationFixtures('money-loop-test', [
    TopupModule,
    WithdrawalModule,
    FinanceModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let topups: TopupService;
  let withdrawals: WithdrawalService;
  let bankAccounts: BankAccountService;
  let finance: FinanceService;
  let promotionFund: PromotionFundService;
  const ownIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init((builder) =>
      builder.overrideProvider(PAYMENT_GATEWAYS).useValue([gateway]),
    );
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    topups = fixtures.moduleRef.get(TopupService);
    withdrawals = fixtures.moduleRef.get(WithdrawalService);
    bankAccounts = fixtures.moduleRef.get(BankAccountService);
    finance = fixtures.moduleRef.get(FinanceService);
    promotionFund = fixtures.moduleRef.get(PromotionFundService);
  });

  // The rows the fixtures don't know about, before they delete the users.
  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      const requests = await manager.findBy(WithdrawalRequest, {
        userId: In(ownIds),
      });
      const orders = await manager.findBy(TopupOrder, { userId: In(ownIds) });
      if (requests.length > 0) {
        await manager.delete(WalletTransaction, {
          refType: 'withdrawal',
          refId: In(requests.map((request) => request.id)),
        });
      }
      if (orders.length > 0) {
        await manager.delete(WalletTransaction, {
          refType: 'topup_order',
          refId: In(orders.map((order) => order.id)),
        });
      }
      // The voucher test's campaign (its vouchers go with it) and the
      // fund's funding row, which point at the test admin.
      await manager.delete(VoucherCampaign, { createdById: In(ownIds) });
      const fundings = await manager.findBy(PromotionFunding, {
        createdById: In(ownIds),
      });
      if (fundings.length > 0) {
        await manager.delete(WalletTransaction, {
          refType: 'promotion_funding',
          refId: In(fundings.map((funding) => funding.id)),
        });
      }
      await manager.delete(PromotionFunding, { createdById: In(ownIds) });
      await manager.delete(WithdrawalRequest, { userId: In(ownIds) });
      await manager.delete(BankAccount, { userId: In(ownIds) });
      await manager.delete(TopupOrder, { userId: In(ownIds) });
    });
    await fixtures.cleanUp();
  });

  // How far the balances and the ledger are apart right now. On a shared
  // development database this is rarely 0 (the suites remove their own
  // rows without putting the system wallets back), so it is measured as a
  // drift that must not move — see finance.e2e-spec.ts.
  async function drift(): Promise<number> {
    const summary = await finance.getSummary();
    return summary.walletsTotal - summary.expectedTotal;
  }

  // A paid top-up, the way the result page gets there: the gateway is
  // asked again and answers that the money arrived.
  async function topUp(userId: number, amount = TOPUP): Promise<void> {
    const order = await topups.create(userId, {
      provider: PaymentProvider.PAYOS,
      amount,
    });
    gateway.states.set(order.orderCode, {
      status: TopupStatus.PAID,
      transactionId: `FT${order.orderCode}`,
    });
    const paid = await topups.findOneForUser(userId, order.orderCode);
    expect(paid.status).toBe(TopupStatus.PAID);
    expect(await fixtures.balanceOf(userId)).toBe(amount);
  }

  const outcome = {
    summary: 'Hợp đồng thuê nhà của bạn còn thiếu điều khoản về đặt cọc.',
    legalBasis: 'Bộ luật Dân sự 2015, Điều 328.',
    recommendations: 'Ký phụ lục ghi rõ mức đặt cọc và điều kiện hoàn cọc.',
  };

  // Client and lawyer, the client funded by a real top-up, booked two days
  // out: where every test below starts.
  async function bookAndPay() {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER);
    ownIds.push(lawyer.user.id, client.id);
    await topUp(client.id);

    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { lawyer, client, slug, id };
  }

  // Completes the consultation, so the earning sits in the lawyer's
  // pending balance with its dispute window still to run.
  async function earn(
    lawyerUserId: number,
    slug: string,
    id: number,
  ): Promise<void> {
    await lifecycle.accept(lawyerUserId, slug);
    // Move the booking into the past so the cron's start step runs it:
    // the outcome is only accepted once the consultation is under way.
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 1) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    expect(await lifecycle.start(id)).toBe(true);
    await lifecycle.submitSummary(lawyerUserId, slug, outcome);
  }

  async function bankAccountFor(userId: number): Promise<number> {
    const account = await bankAccounts.create(userId, {
      bankCode: 'VCB',
      bankName: 'Ngân hàng TMCP Ngoại thương Việt Nam',
      accountNumber: '1012345678',
      // Already in capitals: the DTO's @Transform only runs through the
      // ValidationPipe, and these tests call the service directly.
      accountHolderName: 'NGUYEN VAN A',
    });
    return account.id;
  }

  it('carries a top-up through a consultation to a payout', async () => {
    const driftBefore = await drift();
    const before = await finance.getSummary();
    const { lawyer, client, slug, id } = await bookAndPay();

    // The top-up is counted as money that came into the platform.
    expect((await finance.getSummary()).totalTopup).toBe(
      before.totalTopup + TOPUP,
    );

    // Booking: the price leaves the client for ESCROW.
    const escrowAfterHold = await fixtures.systemBalance(
      SystemWalletCode.ESCROW,
    );
    expect(await fixtures.balanceOf(client.id)).toBe(TOPUP - PRICE);

    // Completion: the fee is revenue, the earning is the lawyer's but not
    // yet theirs to spend.
    const revenueBefore = await fixtures.systemBalance(
      SystemWalletCode.PLATFORM_REVENUE,
    );
    await earn(lawyer.user.id, slug, id);
    expect(await fixtures.balancesOf(lawyer.user.id)).toEqual({
      balance: 0,
      pendingBalance: EARNING,
    });
    expect(
      await fixtures.systemBalance(SystemWalletCode.PLATFORM_REVENUE),
    ).toBe(revenueBefore + FEE);
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrowAfterHold - PRICE,
    );

    // The dispute window passes: the earning becomes withdrawable.
    await dataSource.manager.update(Consultation, id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(id)).toBe(true);
    expect(await fixtures.balancesOf(lawyer.user.id)).toEqual({
      balance: EARNING,
      pendingBalance: 0,
    });

    // Withdrawal: held in ESCROW while the admin works on it.
    const admin = await fixtures.createUser(Role.ADMIN);
    const request = await withdrawals.create(lawyer.user.id, {
      bankAccountId: await bankAccountFor(lawyer.user.id),
      amount: EARNING,
    });
    expect(await fixtures.balanceOf(lawyer.user.id)).toBe(0);
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrowAfterHold - PRICE + EARNING,
    );

    // Paid out: the money leaves the platform for good.
    const paid = await withdrawals.pay(request.id, admin.id, {
      payoutReference: 'FT26102700123456',
    });
    expect(paid.status).toBe(WithdrawalStatus.PAID);
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrowAfterHold - PRICE,
    );

    // §6: what the client put in came out as the lawyer's payout plus the
    // platform's fee, and the books are no further apart than they started.
    const after = await finance.getSummary();
    expect(after.totalWithdrawalPayout).toBe(
      before.totalWithdrawalPayout + EARNING,
    );
    expect(after.totalPlatformFee).toBe(before.totalPlatformFee + FEE);
    expect((await fixtures.balanceOf(client.id)) + EARNING + FEE).toBe(TOPUP);
    expect(await drift()).toBe(driftBefore);
  });

  it('carries a voucher hire through to a payout, the fund paying the discount', async () => {
    // accountant-voucher.md § B2: the owners put money into the fund, a
    // 20.000đ voucher takes that much off the client's price, and the
    // lawyer still earns on the full price.
    const discount = 20_000;
    const admin = await fixtures.createUser(Role.ADMIN);
    ownIds.push(admin.id);
    await promotionFund.recordManualFunding(admin.id, {
      amount: discount,
      bankReference: `FT-LOOP-${Date.now()}`,
    });
    const driftBefore = await drift();
    const before = await finance.getSummary();
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER);
    ownIds.push(lawyer.user.id, client.id);
    await topUp(client.id);
    const campaign = await dataSource.manager.save(VoucherCampaign, {
      name: 'Vòng tiền có voucher (kiểm thử)',
      discountType: VoucherDiscountType.FIXED,
      discountValue: discount,
      quota: 1,
      budget: discount,
      startsAt: new Date(Date.now() - MINUTE_MS),
      endsAt: new Date(Date.now() + 86_400_000),
      status: VoucherCampaignStatus.ACTIVE,
      createdById: admin.id,
    });
    const voucher = await dataSource.manager.save(UserVoucher, {
      campaignId: campaign.id,
      userId: client.id,
      source: UserVoucherSource.GRANTED,
    });

    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
      userVoucherId: voucher.id,
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    expect(await fixtures.balanceOf(client.id)).toBe(TOPUP - PRICE + discount);

    await earn(lawyer.user.id, slug, id);
    await dataSource.manager.update(Consultation, id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(id)).toBe(true);
    expect(await fixtures.balanceOf(lawyer.user.id)).toBe(EARNING);

    const request = await withdrawals.create(lawyer.user.id, {
      bankAccountId: await bankAccountFor(lawyer.user.id),
      amount: EARNING,
    });
    await withdrawals.pay(request.id, admin.id, {
      payoutReference: 'FT26121100123456',
    });

    // The client's top-up and the fund's money together became the
    // lawyer's payout and the platform's full fee.
    const after = await finance.getSummary();
    expect(after.totalPlatformFee).toBe(before.totalPlatformFee + FEE);
    expect((await fixtures.balanceOf(client.id)) + EARNING + FEE).toBe(
      TOPUP + discount,
    );
    expect(await drift()).toBe(driftBefore);
  });

  it('refuses to pay out an earning still inside the dispute window', async () => {
    const { lawyer, slug, id } = await bookAndPay();
    await earn(lawyer.user.id, slug, id);

    // The whole point of holding the earning in the pending bucket (§6):
    // a refund after a dispute can never come out of money already paid
    // out, because it cannot be withdrawn yet.
    const bankAccountId = await bankAccountFor(lawyer.user.id);
    await expect(
      withdrawals.create(lawyer.user.id, { bankAccountId, amount: EARNING }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await fixtures.balancesOf(lawyer.user.id)).toEqual({
      balance: 0,
      pendingBalance: EARNING,
    });
    expect(
      await dataSource.manager.countBy(WithdrawalRequest, {
        userId: lawyer.user.id,
      }),
    ).toBe(0);
  });

  it('gives a cancelled booking back to the wallet it was paid from', async () => {
    const driftBefore = await drift();
    const { client, slug } = await bookAndPay();
    expect(await fixtures.balanceOf(client.id)).toBe(TOPUP - PRICE);

    await lifecycle.cancel('client', client.id, slug, 'Tôi đã tự giải quyết.');

    // Back to the top-up in full, with nothing left in the books: a
    // top-up the client never spent is theirs to withdraw again.
    expect(await fixtures.balanceOf(client.id)).toBe(TOPUP);
    expect(await drift()).toBe(driftBefore);
  });
});
