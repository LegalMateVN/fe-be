import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { omitUndefined } from 'src/common/omit-undefined';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { MAX_TOPUP_AMOUNT, MIN_TOPUP_AMOUNT } from '../topup/dto/topup.dto';
import { getDeletionGraceDays } from '../user/account-deletion';
import { UpdatePlatformSettingDto } from './dto/update-platform-setting.dto';
import { PlatformSetting } from './entities/platform-setting.entity';

const SETTING_ID = 1;

// The rules users and lawyers are told about (deadlines, refunds, fee,
// limits) — what the AI's usage guide quotes, read live so it never states
// a stale number. Listed one by one so a new admin-only setting never goes
// public by accident.
export type PublicPlatformRules = Pick<
  PlatformSetting,
  | 'platformFeePercent'
  | 'newLawyerFeePercent'
  | 'newLawyerPromoHours'
  | 'minServicePrice'
  | 'maxServicePrice'
  | 'requestResponseHours'
  | 'instantResponseSeconds'
  | 'cancelCutoffMinutes'
  | 'slotStepMinutes'
  | 'reminderBeforeMinutes'
  | 'scheduleHorizonDays'
  | 'joinEarlyMinutes'
  | 'roomGraceMinutes'
  | 'noShowCancelMinutes'
  | 'earningHoldHours'
  | 'minWithdrawalAmount'
  | 'dailyWithdrawalLimit'
> & {
  accountDeletionGraceDays: number;
  minTopupAmount: number;
  maxTopupAmount: number;
};

@Injectable()
export class PlatformSettingsService {
  constructor(
    @InjectRepository(PlatformSetting)
    private readonly repository: Repository<PlatformSetting>,
    private readonly configService: ConfigService,
    private readonly auditLog: AuditLogService,
  ) {}

  // The row is seeded by the migration and the CHECK (id = 1) keeps it the
  // only one, so a missing row means the migration didn't run — fail loudly
  // rather than silently invent defaults that could drift from the DB's.
  get(): Promise<PlatformSetting> {
    return this.repository.findOneByOrFail({ id: SETTING_ID });
  }

  async getPublicRules(): Promise<PublicPlatformRules> {
    const setting = await this.get();
    return {
      platformFeePercent: setting.platformFeePercent,
      newLawyerFeePercent: setting.newLawyerFeePercent,
      newLawyerPromoHours: setting.newLawyerPromoHours,
      minServicePrice: setting.minServicePrice,
      maxServicePrice: setting.maxServicePrice,
      requestResponseHours: setting.requestResponseHours,
      instantResponseSeconds: setting.instantResponseSeconds,
      cancelCutoffMinutes: setting.cancelCutoffMinutes,
      slotStepMinutes: setting.slotStepMinutes,
      reminderBeforeMinutes: setting.reminderBeforeMinutes,
      scheduleHorizonDays: setting.scheduleHorizonDays,
      joinEarlyMinutes: setting.joinEarlyMinutes,
      roomGraceMinutes: setting.roomGraceMinutes,
      noShowCancelMinutes: setting.noShowCancelMinutes,
      earningHoldHours: setting.earningHoldHours,
      minWithdrawalAmount: setting.minWithdrawalAmount,
      dailyWithdrawalLimit: setting.dailyWithdrawalLimit,
      accountDeletionGraceDays: getDeletionGraceDays(this.configService),
      minTopupAmount: MIN_TOPUP_AMOUNT,
      maxTopupAmount: MAX_TOPUP_AMOUNT,
    };
  }

  async update(
    dto: UpdatePlatformSettingDto,
    adminId: number,
  ): Promise<PlatformSetting> {
    const setting = await this.get();
    const changes = omitUndefined(dto);
    const next = { ...setting, ...changes };

    if (next.minServicePrice > next.maxServicePrice) {
      throw new BadRequestException(t('platformSettings.servicePriceRange'));
    }
    if (next.minWithdrawalAmount > next.dailyWithdrawalLimit) {
      throw new BadRequestException(t('platformSettings.withdrawalRange'));
    }
    if (next.newLawyerFeePercent > next.platformFeePercent) {
      throw new BadRequestException(t('platformSettings.newLawyerFeeRange'));
    }

    // Only what really changed, old → new, for the audit log.
    const changed = Object.fromEntries(
      Object.entries(changes)
        // String() so a decimal column read as text equals the same number.
        .filter(
          ([key, value]) =>
            String(setting[key as keyof PlatformSetting]) !== String(value),
        )
        .map(([key, value]) => [
          key,
          { from: setting[key as keyof PlatformSetting], to: value },
        ]),
    );
    Object.assign(setting, changes, { updatedById: adminId });
    return this.repository.manager.transaction(async (manager) => {
      const saved = await manager.save(setting);
      if (Object.keys(changed).length > 0) {
        await this.auditLog.record(manager, {
          actor: adminId,
          action: AuditAction.PLATFORM_SETTINGS_UPDATED,
          targetType: AuditTargetType.PLATFORM_SETTINGS,
          targetId: saved.id,
          data: { changes: changed },
        });
      }
      return saved;
    });
  }
}
