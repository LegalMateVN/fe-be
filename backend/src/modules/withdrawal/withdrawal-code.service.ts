import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { t } from 'src/i18n/messages';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import {
  ConfirmWithdrawalDto,
  CreateWithdrawalDto,
} from './dto/withdrawal.dto';
import { WithdrawalCode } from './entities/withdrawal-code.entity';
import { WithdrawalResponse } from './withdrawal.mapper';
import { WithdrawalService } from './withdrawal.service';

// Longer than a similar system's 2-minute SMS code: mail can take a while to arrive.
export const WITHDRAWAL_CODE_TTL_MINUTES = 10;
export const WITHDRAWAL_CODE_MAX_ATTEMPTS = 5;
export const WITHDRAWAL_CODE_COOLDOWN_SECONDS = 60;

export interface IssuedWithdrawalCode {
  // Masked, e.g. "ng***@example.com" — enough to say where to look.
  sentTo: string;
  expiresAt: Date;
}

// Approving a withdrawal with a code mailed to the owner (phase2-data-model.md
// §3.3, "Xác nhận rút tiền bằng email"). The spec asks for an OTP on
// sensitive transactions; the address is the one Keycloak verified at
// sign-up, and the mail costs nothing, unlike the SMS the spec suggested.
//
// Like a similar system's inquiry → confirm, the code belongs to one request — this
// account, this amount — so it can't approve a different payout. Only the
// newest unused code of an owner counts.
@Injectable()
export class WithdrawalCodeService {
  private readonly logger = new Logger(WithdrawalCodeService.name);

  constructor(
    @InjectRepository(WithdrawalCode)
    private readonly codes: Repository<WithdrawalCode>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly withdrawalService: WithdrawalService,
    private readonly mailService: MailService,
  ) {}

  async issue(
    userId: number,
    dto: CreateWithdrawalDto,
    now = new Date(),
  ): Promise<IssuedWithdrawalCode> {
    // Against mail spam: a code still waiting to be typed holds the next one
    // back for a minute. One already spent on a request doesn't — the owner
    // may well want a second withdrawal right away.
    const last = await this.codes.findOne({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    if (last && !last.usedAt) {
      const wait =
        WITHDRAWAL_CODE_COOLDOWN_SECONDS -
        Math.floor((now.getTime() - last.createdAt.getTime()) / 1000);
      if (wait > 0) {
        throw new HttpException(
          t('withdrawal.codeCooldown', { seconds: wait }),
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    // A code for a request that can only be refused would just waste a mail.
    const account = await this.withdrawalService.assertCanRequest(userId, dto);
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException();

    await this.codes.update({ userId, usedAt: IsNull() }, { usedAt: now });
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAt = new Date(
      now.getTime() + WITHDRAWAL_CODE_TTL_MINUTES * 60_000,
    );
    const saved = await this.codes.save(
      this.codes.create({
        userId,
        bankAccountId: account.id,
        amount: dto.amount,
        // Replaced right below, once the row has the id the hash includes.
        codeHash: '',
        expiresAt,
        createdAt: now,
      }),
    );
    await this.codes.update(saved.id, { codeHash: hashCode(saved.id, code) });

    await this.mailService.sendWithdrawalCode(user.email, {
      code,
      amount: dto.amount,
      account: `${account.bankName} ••••${account.accountNumber.slice(-4)}`,
      minutes: WITHDRAWAL_CODE_TTL_MINUTES,
    });
    this.logger.log(
      `Withdrawal code ${saved.id} sent: user id=${userId}, ${dto.amount}`,
    );
    return { sentTo: maskEmail(user.email), expiresAt };
  }

  // Spends the code, then makes the request. The code is taken with a
  // conditional UPDATE so two submits with the same code can't both pass;
  // if the request itself is refused (the balance moved in between), the
  // code is given back for another try.
  async confirm(
    userId: number,
    dto: ConfirmWithdrawalDto,
  ): Promise<WithdrawalResponse> {
    const current = await this.codes.findOne({
      where: {
        userId,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });
    if (!current || current.attempts >= WITHDRAWAL_CODE_MAX_ATTEMPTS) {
      throw new BadRequestException(t('withdrawal.codeExpired'));
    }
    if (
      current.bankAccountId !== dto.bankAccountId ||
      current.amount !== dto.amount
    ) {
      throw new BadRequestException(t('withdrawal.codeOtherRequest'));
    }
    if (!sameHash(current.codeHash, hashCode(current.id, dto.code))) {
      await this.codes.increment({ id: current.id }, 'attempts', 1);
      const left = WITHDRAWAL_CODE_MAX_ATTEMPTS - current.attempts - 1;
      throw new BadRequestException(
        left > 0
          ? t('withdrawal.codeInvalid', { left })
          : t('withdrawal.codeExpired'),
      );
    }

    const taken = await this.codes
      .createQueryBuilder()
      .update(WithdrawalCode)
      .set({ usedAt: () => 'now()' })
      .where(
        'id = :id AND "usedAt" IS NULL AND "expiresAt" > now() AND attempts < :max',
        { id: current.id, max: WITHDRAWAL_CODE_MAX_ATTEMPTS },
      )
      .execute();
    if (!taken.affected) {
      throw new BadRequestException(t('withdrawal.codeExpired'));
    }

    try {
      return await this.withdrawalService.create(userId, dto);
    } catch (error) {
      await this.codes.update(current.id, { usedAt: null });
      throw error;
    }
  }
}

function hashCode(id: number, code: string): string {
  return createHash('sha256').update(`${id}:${code}`).digest('hex');
}

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}
