import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

// Every field optional — the admin page can save one section at a time.
// Cross-field rules (min <= max) are checked in PlatformSettingsService
// since class-validator only sees one field at a time.
export class UpdatePlatformSettingDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 50, example: 10 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50)
  platformFeePercent?: number;

  // The new-lawyer fee (accountant-voucher.md § B8 L1). At most the
  // standard fee, checked in PlatformSettingsService.
  @ApiPropertyOptional({ minimum: 0, maximum: 50, example: 7 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50)
  newLawyerFeePercent?: number;

  // 0 = no promotion for lawyers approved from then on.
  @ApiPropertyOptional({ minimum: 0, maximum: 720, example: 72 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  newLawyerPromoHours?: number;

  @ApiPropertyOptional({ minimum: 0, example: 50000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minServicePrice?: number;

  @ApiPropertyOptional({ minimum: 0, example: 10000000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxServicePrice?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 168, example: 24 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  requestResponseHours?: number;

  @ApiPropertyOptional({ minimum: 30, maximum: 600, example: 120 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(600)
  instantResponseSeconds?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1440, example: 30 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  cancelCutoffMinutes?: number;

  @ApiPropertyOptional({ enum: [15, 30, 60], example: 30 })
  @IsOptional()
  @IsIn([15, 30, 60])
  slotStepMinutes?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 120, example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  reminderBeforeMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 60, example: 14 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  scheduleHorizonDays?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 30, example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(30)
  joinEarlyMinutes?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 30, example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(30)
  roomGraceMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 60, example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  noShowCancelMinutes?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 720, example: 72 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  earningHoldHours?: number;

  @ApiPropertyOptional({ minimum: 10000, example: 50000 })
  @IsOptional()
  @IsInt()
  @Min(10000)
  minWithdrawalAmount?: number;

  @ApiPropertyOptional({ minimum: 10000, example: 20000000 })
  @IsOptional()
  @IsInt()
  @Min(10000)
  dailyWithdrawalLimit?: number;
}
