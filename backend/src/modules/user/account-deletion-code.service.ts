import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  hashOneTimeCode,
  maskEmail,
  newOneTimeCode,
  sameOneTimeCodeHash,
} from 'src/common/one-time-code';
import { t } from 'src/i18n/messages';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { AccountDeletionCode } from './entities/account-deletion-code.entity';
import { User } from './entities/user.entity';

export const DELETION_CODE_TTL_MINUTES = 10;
export const DELETION_CODE_MAX_ATTEMPTS = 5;
export const DELETION_CODE_COOLDOWN_SECONDS = 60;

export interface IssuedDeletionCode {
  sentTo: string;
  expiresAt: Date;
}

// How an account without a password (made through Google) confirms its own
// deletion: a code mailed to its address, the same rules as the withdrawal
// code (10 minutes, 5 tries, a new one at most once a minute). A stolen
// session alone still can't delete the account.
@Injectable()
export class AccountDeletionCodeService {
  private readonly logger = new Logger(AccountDeletionCodeService.name);

  constructor(
    @InjectRepository(AccountDeletionCode)
    private readonly codes: Repository<AccountDeletionCode>,
    private readonly mailService: MailService,
  ) {}

  async issue(
    user: Pick<User, 'id' | 'email'>,
    now = new Date(),
  ): Promise<IssuedDeletionCode> {
    const last = await this.codes.findOne({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
    if (last && !last.usedAt) {
      const wait =
        DELETION_CODE_COOLDOWN_SECONDS -
        Math.floor((now.getTime() - last.createdAt.getTime()) / 1000);
      if (wait > 0) {
        throw new HttpException(
          t('user.deletionCodeCooldown', { seconds: wait }),
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    await this.codes.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: now },
    );
    const code = newOneTimeCode();
    const expiresAt = new Date(
      now.getTime() + DELETION_CODE_TTL_MINUTES * 60_000,
    );
    const saved = await this.codes.save(
      this.codes.create({
        userId: user.id,
        // Replaced right below, once the row has the id the hash includes.
        codeHash: '',
        expiresAt,
        createdAt: now,
      }),
    );
    await this.codes.update(saved.id, {
      codeHash: hashOneTimeCode(saved.id, code),
    });

    await this.mailService.sendAccountDeletionCode(
      user.email,
      code,
      DELETION_CODE_TTL_MINUTES,
    );
    this.logger.log(`Deletion code ${saved.id} sent: user id=${user.id}`);
    return { sentTo: maskEmail(user.email), expiresAt };
  }

  // Spends the newest code, or says why it can't be spent. Taken with a
  // conditional UPDATE, so the same code can't pass twice.
  async consume(userId: number, code: string): Promise<void> {
    const current = await this.codes.findOne({
      where: { userId, usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    if (!current || current.attempts >= DELETION_CODE_MAX_ATTEMPTS) {
      throw new BadRequestException(t('user.deletionCodeExpired'));
    }
    if (
      !sameOneTimeCodeHash(current.codeHash, hashOneTimeCode(current.id, code))
    ) {
      await this.codes.increment({ id: current.id }, 'attempts', 1);
      const left = DELETION_CODE_MAX_ATTEMPTS - current.attempts - 1;
      throw new BadRequestException(
        left > 0
          ? t('user.deletionCodeInvalid', { left })
          : t('user.deletionCodeExpired'),
      );
    }

    const taken = await this.codes
      .createQueryBuilder()
      .update(AccountDeletionCode)
      .set({ usedAt: () => 'now()' })
      .where(
        'id = :id AND "usedAt" IS NULL AND "expiresAt" > now() AND attempts < :max',
        { id: current.id, max: DELETION_CODE_MAX_ATTEMPTS },
      )
      .execute();
    if (!taken.affected) {
      throw new BadRequestException(t('user.deletionCodeExpired'));
    }
  }

  // The deletion failed after the code was spent (e.g. money still in the
  // wallet): the owner can fix that and use the same code again.
  async giveBack(userId: number): Promise<void> {
    const last = await this.codes.findOne({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    if (last && last.expiresAt.getTime() > Date.now()) {
      await this.codes.update(last.id, { usedAt: null });
    }
  }
}
