// Mirrors PlatformSetting on the backend (single row, see
// src/modules/platform-settings). Amounts are VND integers.
export interface PlatformSettings {
  platformFeePercent: number;
  // The new-lawyer fee (accountant-voucher.md § B8 L1); 0 hours = off.
  newLawyerFeePercent: number;
  newLawyerPromoHours: number;
  minServicePrice: number;
  maxServicePrice: number;
  requestResponseHours: number;
  instantResponseSeconds: number;
  cancelCutoffMinutes: number;
  slotStepMinutes: number;
  reminderBeforeMinutes: number;
  scheduleHorizonDays: number;
  joinEarlyMinutes: number;
  roomGraceMinutes: number;
  noShowCancelMinutes: number;
  earningHoldHours: number;
  minWithdrawalAmount: number;
  dailyWithdrawalLimit: number;
  updatedAt: string;
}

export type PlatformSettingsField = Exclude<keyof PlatformSettings, "updatedAt">;

export type UpdatePlatformSettingsPayload = Partial<
  Pick<PlatformSettings, PlatformSettingsField>
>;
