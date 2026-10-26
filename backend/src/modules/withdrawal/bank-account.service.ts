import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { omitUndefined } from 'src/common/omit-undefined';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import {
  CreateBankAccountDto,
  MAX_BANK_ACCOUNTS,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import { BankAccount } from './entities/bank-account.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { WithdrawalStatus } from './enums/withdrawal.enums';
import {
  BankAccountResponse,
  toBankAccountResponse,
} from './withdrawal.mapper';

// The bank accounts a user may be paid out to (phase2-data-model.md §3.3).
// They are personal data: AccountPurgeService removes them when the account
// is anonymized, while the withdrawal requests that used them stay, holding
// their own bankSnapshot.
@Injectable()
export class BankAccountService {
  constructor(
    @InjectRepository(BankAccount)
    private readonly repository: Repository<BankAccount>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async findAllForUser(userId: number): Promise<BankAccountResponse[]> {
    const accounts = await this.repository.find({
      where: { userId },
      order: { isDefault: 'DESC', id: 'DESC' },
    });
    return accounts.map(toBankAccountResponse);
  }

  async create(
    userId: number,
    dto: CreateBankAccountDto,
  ): Promise<BankAccountResponse> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(BankAccount);
      const count = await repo.countBy({ userId });
      if (count >= MAX_BANK_ACCOUNTS) {
        throw new BadRequestException(t('bankAccount.limitReached'));
      }
      if (
        await repo.existsBy({
          userId,
          bankCode: dto.bankCode,
          accountNumber: dto.accountNumber,
        })
      ) {
        throw new BadRequestException(t('bankAccount.duplicate'));
      }
      // The first one saved is the one the withdrawal form preselects.
      const isDefault = dto.isDefault ?? count === 0;
      if (isDefault) await this.clearDefault(manager, userId);
      return repo.save(repo.create({ ...dto, userId, isDefault }));
    });
    return toBankAccountResponse(saved);
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateBankAccountDto,
  ): Promise<BankAccountResponse> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(BankAccount);
      const account = await this.findOwnOrThrow(repo, userId, id);
      const changes = omitUndefined(dto);
      const next = { ...account, ...changes };
      if (
        await repo.existsBy({
          userId,
          bankCode: next.bankCode,
          accountNumber: next.accountNumber,
          id: Not(id),
        })
      ) {
        throw new BadRequestException(t('bankAccount.duplicate'));
      }
      // Unsetting the last default would leave the form with nothing
      // preselected, so only setting one is honoured.
      if (changes.isDefault) await this.clearDefault(manager, userId, id);
      else delete changes.isDefault;
      Object.assign(account, changes);
      return repo.save(account);
    });
    return toBankAccountResponse(saved);
  }

  // Soft delete: a withdrawal request still points at the row. One waiting
  // for an admin keeps it, so the queue never shows a removed account.
  async remove(userId: number, id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(BankAccount);
      const account = await this.findOwnOrThrow(repo, userId, id);
      const pending = await manager.existsBy(WithdrawalRequest, {
        bankAccountId: id,
        status: WithdrawalStatus.PENDING,
      });
      if (pending) throw new BadRequestException(t('bankAccount.inUse'));
      await repo.softRemove(account);
      if (account.isDefault) {
        const next = await repo.findOne({
          where: { userId },
          order: { id: 'DESC' },
        });
        if (next) await repo.update(next.id, { isDefault: true });
      }
    });
  }

  // Used by WithdrawalService to snapshot the account being paid to.
  async findOwnedOrThrow(
    manager: EntityManager,
    userId: number,
    id: number,
  ): Promise<BankAccount> {
    return this.findOwnOrThrow(manager.getRepository(BankAccount), userId, id);
  }

  private async findOwnOrThrow(
    repo: Repository<BankAccount>,
    userId: number,
    id: number,
  ): Promise<BankAccount> {
    const account = await repo.findOneBy({ id, userId });
    if (!account) throw new NotFoundException(t('bankAccount.notFound'));
    return account;
  }

  // UQ_BankAccounts_one_default refuses two defaults, so the old one is
  // cleared inside the same transaction before the new one is set.
  private async clearDefault(
    manager: EntityManager,
    userId: number,
    exceptId?: number,
  ): Promise<void> {
    await manager.update(
      BankAccount,
      exceptId
        ? { userId, isDefault: true, id: Not(exceptId) }
        : { userId, isDefault: true },
      { isDefault: false },
    );
  }
}
