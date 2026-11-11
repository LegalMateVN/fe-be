import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { t } from 'src/i18n/messages';
import { PaymentProvider, TopupClient } from '../enums/topup.enums';

// VND. MoMo accepts 1,000–50,000,000 per payment; the floor is ours.
export const MIN_TOPUP_AMOUNT = 10_000;
export const MAX_TOPUP_AMOUNT = 50_000_000;

export class CreateTopupDto {
  @ApiProperty({ enum: PaymentProvider })
  @IsEnum(PaymentProvider, { message: () => t('topup.providerInvalid') })
  provider: PaymentProvider;

  @ApiProperty({ minimum: MIN_TOPUP_AMOUNT, maximum: MAX_TOPUP_AMOUNT })
  @Type(() => Number)
  @IsInt({ message: () => t('topup.amountInvalid') })
  @Min(MIN_TOPUP_AMOUNT, { message: () => t('topup.amountInvalid') })
  @Max(MAX_TOPUP_AMOUNT, { message: () => t('topup.amountInvalid') })
  amount: number;

  @ApiPropertyOptional({
    enum: TopupClient,
    default: TopupClient.WEB,
    description:
      'app: the gateway returns to the mobile app (APP_TOPUP_RETURN_URL) instead of the web result page',
  })
  @IsOptional()
  @IsEnum(TopupClient, { message: () => t('topup.clientInvalid') })
  client?: TopupClient;
}
