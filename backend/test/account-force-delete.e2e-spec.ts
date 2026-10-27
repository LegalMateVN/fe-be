import { BadRequestException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { ConsultationStatus } from 'src/modules/consultation/enums/consultation.enums';
import {
  LawyerConsultationTab,
  QueryLawyerConsultationsDto,
} from 'src/modules/consultation/dto/query-consultation.dto';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { UserService } from 'src/modules/user/user.service';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import {
  SystemWalletCode,
  WalletTransactionType,
} from 'src/modules/wallet/enums/wallet.enums';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const FUNDS = 1_000_000;
const NOTE = 'Đã chuyển khoản lại cho người dùng, mã FT26102700999';

// Forcing an account out when it still has open consultations
// (phase2-data-model.md §7). Until step 4b there was no cancellation to
// call, so this was refused; now the deletion has to cancel them, refund
// whoever paid, and only then write out what is left in the wallet — in one
// transaction, so a failure can't leave an account half gone.
//
//   npm run test:e2e -- account-force-delete
describe('Forced account deletion (database)', () => {
  const fixtures = new ConsultationFixtures('force-delete-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let users: UserService;
  let consultations: ConsultationService;
  let wallets: WalletService;
  let adminId: number;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    users = fixtures.moduleRef.get(UserService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    wallets = fixtures.moduleRef.get(WalletService);
    adminId = (await fixtures.createUser(Role.ADMIN)).id;
  });

  afterAll(() => fixtures.cleanUp());

  // A funded client with a booking the lawyer hasn't answered yet.
  async function booked(): Promise<{
    lawyer: TestLawyer;
    client: User;
    id: number;
  }> {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER);
    await wallets.adjust(client.id, adminId, {
      amount: FUNDS,
      note: 'Nạp tiền thử nghiệm',
    });
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { lawyer, client, id };
  }

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  const notificationsOf = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: { userId },
      order: { id: 'ASC' },
    });

  it("cancels a client's booking, refunds it, then empties their wallet", async () => {
    const { lawyer, client, id } = await booked();
    const escrowBefore = await fixtures.systemBalance(SystemWalletCode.ESCROW);
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS - PRICE);

    const result = await users.forceDelete(client.id, adminId, NOTE);

    expect(result).toEqual({
      deletedId: client.id,
      refundedAmount: FUNDS,
      cancelledConsultations: 1,
    });
    expect(await reload(id)).toMatchObject({
      status: ConsultationStatus.CANCELLED,
      settlementStatus: 'refunded',
      cancelledById: adminId,
    });
    // The price came back from ESCROW and left with the rest of the
    // balance: refunding before writing out is what makes that whole.
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrowBefore - PRICE,
    );
    expect(await fixtures.balancesOf(client.id)).toEqual({
      balance: 0,
      pendingBalance: 0,
    });
    const written = await dataSource.manager.findBy(WalletTransaction, {
      refType: 'account_deletion',
      refId: client.id,
    });
    expect(written).toHaveLength(1);
    expect(written[0]).toMatchObject({
      type: WalletTransactionType.ACCOUNT_DELETION_REFUND,
      amount: FUNDS,
      note: NOTE,
    });

    // The lawyer keeps the record: Users.deletedAt is a @DeleteDateColumn,
    // so a join written without withDeleted() first would drop the row the
    // moment the client is gone, and the lawyer would lose a consultation
    // they are owed a record of (§7).
    const past = await consultations.findForLawyer(
      lawyer.user.id,
      // skip is a getter on PageOptionsDto, so the DTO has to be built.
      Object.assign(new QueryLawyerConsultationsDto(), {
        tab: LawyerConsultationTab.PAST,
      }),
    );
    expect(past.items.map((item) => item.status)).toEqual(['cancelled']);

    // The lawyer hears about it; the deleted account is not notified.
    expect(
      (await notificationsOf(lawyer.user.id)).map((row) => row.type),
    ).toContain(NotificationType.CONSULTATION_CANCELLED);
    expect(await notificationsOf(client.id)).toHaveLength(0);
  });

  it("refunds the client when it is the lawyer's account that goes", async () => {
    const { lawyer, client, id } = await booked();

    const result = await users.forceDelete(lawyer.user.id, adminId, NOTE);

    expect(result).toMatchObject({
      refundedAmount: 0, // the lawyer never earned anything from it
      cancelledConsultations: 1,
    });
    expect(await reload(id)).toMatchObject({
      status: ConsultationStatus.CANCELLED,
      settlementStatus: 'refunded',
    });
    // The client is a live account: their money stays theirs.
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
    expect((await notificationsOf(client.id)).map((row) => row.type)).toContain(
      NotificationType.CONSULTATION_CANCELLED,
    );
  });

  it('leaves a consultation under dispute alone and refuses the deletion', async () => {
    const { client, id } = await booked();
    await dataSource.manager.update(Consultation, id, {
      status: ConsultationStatus.DISPUTED,
    });

    await expect(
      users.forceDelete(client.id, adminId, NOTE),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Nothing moved: the account is still there with its money held.
    expect(await reload(id)).toMatchObject({
      status: ConsultationStatus.DISPUTED,
      settlementStatus: 'held',
    });
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS - PRICE);
    const user = await dataSource.manager.findOne(User, {
      where: { id: client.id },
      withDeleted: true,
    });
    expect(user?.deletedAt).toBeNull();

    // Put it back so the fixtures can refund and clean up.
    await dataSource.manager.update(Consultation, id, {
      status: ConsultationStatus.REQUESTED,
    });
  });
});
