import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PlatformSetting } from './entities/platform-setting.entity';
import { PlatformSettingsService } from './platform-settings.service';

const SETTING: PlatformSetting = {
  id: 1,
  platformFeePercent: 12.5,
  newLawyerFeePercent: 7,
  newLawyerPromoHours: 72,
  minServicePrice: 50_000,
  maxServicePrice: 10_000_000,
  requestResponseHours: 12,
  instantResponseSeconds: 90,
  cancelCutoffMinutes: 60,
  slotStepMinutes: 30,
  reminderBeforeMinutes: 15,
  scheduleHorizonDays: 7,
  joinEarlyMinutes: 5,
  roomGraceMinutes: 5,
  noShowCancelMinutes: 10,
  earningHoldHours: 48,
  minWithdrawalAmount: 100_000,
  dailyWithdrawalLimit: 5_000_000,
  updatedById: 9,
  updatedAt: new Date('2026-11-01T00:00:00Z'),
};

function service(env: Record<string, string> = {}) {
  const repository = {
    findOneByOrFail: jest.fn(() => Promise.resolve({ ...SETTING })),
  } as unknown as Repository<PlatformSetting>;
  const config = new ConfigService(env);
  return new PlatformSettingsService(repository, config, {} as AuditLogService);
}

describe('PlatformSettingsService.getPublicRules', () => {
  it('returns the live values, the deletion grace period and top-up limits', async () => {
    const rules = await service({
      ACCOUNT_DELETION_GRACE_DAYS: '30',
    }).getPublicRules();

    expect(rules).toMatchObject({
      platformFeePercent: 12.5,
      newLawyerFeePercent: 7,
      newLawyerPromoHours: 72,
      cancelCutoffMinutes: 60,
      instantResponseSeconds: 90,
      earningHoldHours: 48,
      accountDeletionGraceDays: 30,
      minTopupAmount: 10_000,
      maxTopupAmount: 50_000_000,
    });
  });

  it('never exposes who changed the settings or when', async () => {
    const rules = await service().getPublicRules();

    expect(rules).not.toHaveProperty('id');
    expect(rules).not.toHaveProperty('updatedById');
    expect(rules).not.toHaveProperty('updatedAt');
    expect(rules.accountDeletionGraceDays).toBe(14);
  });
});
