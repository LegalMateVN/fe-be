import { ModuleMetadata } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Test, TestingModule, TestingModuleBuilder } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { ConsultationModule } from 'src/modules/consultation/consultation.module';
import {
  Consultation,
  paidAmountOf,
} from 'src/modules/consultation/entities/consultation.entity';
import { Conversation } from 'src/modules/conversation/entities/conversation.entity';
import { SettlementStatus } from 'src/modules/consultation/enums/consultation.enums';
import { LawyerAvailability } from 'src/modules/lawyer/entities/lawyer-availability.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { LawyerService } from 'src/modules/lawyer/entities/lawyer-service.entity';
import { VerificationStatus } from 'src/modules/lawyer/enums/lawyer.enums';
import {
  ConsultationReminderMail,
  MailService,
  NewLawyerFeeMail,
} from 'src/modules/mail/mail.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { PlatformSetting } from 'src/modules/platform-settings/entities/platform-setting.entity';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { DataSource, In } from 'typeorm';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

export const MINUTE_MS = 60_000;
export const PRICE = 300_000;
export const DURATION_MINUTES = 60;

export interface TestLawyer {
  user: User;
  profile: LawyerProfile;
  service: LawyerService;
  // On the slot grid two days from now, inside the lawyer's open window
  // (an hour before to three hours after).
  startAt: Date;
}

// ConsultationModule against the real databases (the local stack's
// Postgres and MongoDB, from backend/.env, migrations applied), with the accounts the
// consultation specs need. Booking and the lifecycle run their own
// transactions, so everything is committed and removed by cleanUp: money
// still held is refunded first, and the system wallets are then put back
// as they were (snapshotSystemWallets), so a run leaves the books exactly
// as it found them.
//
// `extraImports` adds modules alongside ConsultationModule, for a spec that
// follows the money past the consultation itself (money-loop.e2e-spec.ts).
export class ConsultationFixtures {
  moduleRef: TestingModule;
  dataSource: DataSource;
  settings: PlatformSetting;
  // The reminders the lifecycle mailed, recorded instead of sent: the
  // local .env may name a real SMTP server, which is slow enough to time
  // a test out and would mail the made-up test addresses.
  readonly reminders: { to: string; mail: ConsultationReminderMail }[] = [];
  // The same for the new-lawyer fee notices (LawyerModule's job).
  readonly feeNotices: { to: string; mail: NewLawyerFeeMail }[] = [];
  private practiceAreaId: number;
  private systemWallets: SystemWalletSnapshot;
  private readonly userIds: number[] = [];

  constructor(
    private readonly label: string,
    private readonly extraImports: NonNullable<ModuleMetadata['imports']> = [],
  ) {}

  // `configure` gets the builder before it is compiled, for a spec that
  // needs a provider replaced (money-loop.e2e-spec.ts scripts the gateway).
  async init(
    configure?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
  ): Promise<void> {
    const builder = Test.createTestingModule({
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
        // ConsultationModule reads a consultation's messages for the admin
        // (and the chat module stores them there).
        MongooseModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            uri: config.getOrThrow<string>('MONGODB_URI'),
          }),
        }),
        ConsultationModule,
        ...this.extraImports,
      ],
    })
      .overrideProvider(MailService)
      .useValue({
        sendConsultationReminder: (
          to: string,
          mail: ConsultationReminderMail,
        ) => {
          this.reminders.push({ to, mail });
          return Promise.resolve();
        },
        sendNewLawyerFeeNotice: (to: string, mail: NewLawyerFeeMail) => {
          this.feeNotices.push({ to, mail });
          return Promise.resolve();
        },
      });
    this.moduleRef = await (configure ? configure(builder) : builder).compile();
    this.dataSource = this.moduleRef.get(DataSource);
    this.systemWallets = await snapshotSystemWallets(this.dataSource);
    this.settings = await this.dataSource.manager.findOneByOrFail(
      PlatformSetting,
      { id: 1 },
    );
    const area = await this.dataSource.manager.findOneOrFail(PracticeArea, {
      where: { isActive: true },
      order: { id: 'ASC' },
    });
    this.practiceAreaId = area.id;
  }

  async cleanUp(): Promise<void> {
    const wallets = this.moduleRef.get(WalletService);
    await this.dataSource.transaction(async (manager) => {
      const consultations = await manager.find(Consultation, {
        where: { userId: In(this.userIds) },
      });
      for (const consultation of consultations) {
        if (consultation.settlementStatus !== SettlementStatus.HELD) continue;
        await wallets.refundConsultation(manager, {
          consultationId: consultation.id,
          userId: consultation.userId,
          amount: paidAmountOf(consultation),
          subsidy: consultation.discountAmount,
        });
      }
      if (consultations.length > 0) {
        // The completed ones' invoices, replacements first (they point at
        // what they replace); then the series counters go back to the last
        // invoice left, so real invoices keep numbering without a gap.
        const consultationIds = consultations.map((row) => row.id);
        await manager.query(
          `DELETE FROM "Invoices" WHERE "consultationId" = ANY($1) AND "replacesInvoiceId" IS NOT NULL`,
          [consultationIds],
        );
        await manager.query(
          `DELETE FROM "Invoices" WHERE "consultationId" = ANY($1)`,
          [consultationIds],
        );
        await manager.query(
          `DELETE FROM "InvoiceSeries" s WHERE NOT EXISTS (SELECT 1 FROM "Invoices" i WHERE i."series" = s."series")`,
        );
        await manager.query(
          `UPDATE "InvoiceSeries" s SET "lastNumber" = (SELECT max(i."number") FROM "Invoices" i WHERE i."series" = s."series")`,
        );
        // Vouchers spent on them point at them (RESTRICT); the spec
        // deletes its campaigns, and the rest of their vouchers with them.
        await manager.query(
          `DELETE FROM "UserVouchers" WHERE "consultationId" = ANY($1)`,
          [consultationIds],
        );
        await manager.delete(Consultation, {
          id: In(consultations.map((row) => row.id)),
        });
      }
      // Conversations point at Users and LawyerProfiles with RESTRICT
      // (they are evidence in a dispute, §7), so the test threads have to
      // go before the accounts do — and after the consultations, which
      // point at them. Both sides are covered: a test client's threads,
      // and a test lawyer's.
      const profiles = await manager.findBy(LawyerProfile, {
        userId: In(this.userIds),
      });
      await manager.delete(Conversation, { userId: In(this.userIds) });
      if (profiles.length > 0) {
        await manager.delete(Conversation, {
          lawyerProfileId: In(profiles.map((profile) => profile.id)),
        });
      }
      // The test users' side of the ledger; the system wallets keep theirs.
      const userWallets = await manager.findBy(Wallet, {
        userId: In(this.userIds),
      });
      if (userWallets.length > 0) {
        await manager.delete(WalletTransaction, {
          walletId: In(userWallets.map((wallet) => wallet.id)),
        });
      }
      await manager.delete(Wallet, { userId: In(this.userIds) });
      await manager.delete(Notification, { userId: In(this.userIds) });
      // Profiles, services and windows go with the lawyer (CASCADE).
      await manager.delete(User, { id: In(this.userIds) });
    });
    await this.systemWallets.restore();
    await this.moduleRef.close();
  }

  async createUser(role: Role, balance = 0): Promise<User> {
    const user = await this.dataSource.manager.save(User, {
      name: role === Role.LAWYER ? 'Luật sư Kiểm Thử' : 'Khách Kiểm Thử',
      email: `${this.label}-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    this.userIds.push(user.id);
    // Setup only: real money only ever enters through the ledger.
    if (balance > 0) {
      await this.dataSource.manager.insert(Wallet, {
        userId: user.id,
        balance,
      });
    }
    return user;
  }

  nextStart(daysAhead = 2): Date {
    const stepMs = this.settings.slotStepMinutes * MINUTE_MS;
    return new Date(
      Math.ceil((Date.now() + daysAhead * 86_400_000) / stepMs) * stepMs,
    );
  }

  async createLawyer(
    overrides: Partial<LawyerProfile> = {},
    service: Partial<LawyerService> = {},
  ): Promise<TestLawyer> {
    const user = await this.createUser(Role.LAWYER);
    const profile = await this.dataSource.manager.save(LawyerProfile, {
      userId: user.id,
      verificationStatus: VerificationStatus.APPROVED,
      approvedAt: new Date(),
      ...overrides,
    });
    const offering = await this.dataSource.manager.save(LawyerService, {
      lawyerProfileId: profile.id,
      practiceAreaId: this.practiceAreaId,
      name: 'Tư vấn hợp đồng',
      durationMinutes: DURATION_MINUTES,
      price: PRICE,
      ...service,
    });
    const startAt = this.nextStart();
    await this.dataSource.manager.insert(LawyerAvailability, {
      lawyerProfileId: profile.id,
      startAt: new Date(startAt.getTime() - 60 * MINUTE_MS),
      endAt: new Date(startAt.getTime() + 180 * MINUTE_MS),
    });
    return { user, profile, service: offering, startAt };
  }

  async balancesOf(
    userId: number,
  ): Promise<{ balance: number; pendingBalance: number }> {
    const wallet = await this.dataSource.manager.findOneBy(Wallet, { userId });
    return {
      balance: wallet?.balance ?? 0,
      pendingBalance: wallet?.pendingBalance ?? 0,
    };
  }

  async balanceOf(userId: number): Promise<number> {
    return (await this.balancesOf(userId)).balance;
  }

  async systemBalance(code: SystemWalletCode): Promise<number> {
    const wallet = await this.dataSource.manager.findOneByOrFail(Wallet, {
      code,
    });
    return wallet.balance;
  }
}
