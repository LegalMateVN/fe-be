import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsOptional, IsPositive } from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { WalletTransactionType } from '../../wallet/enums/wallet.enums';

export class FinanceTransactionQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: WalletTransactionType })
  @IsOptional()
  @IsEnum(WalletTransactionType)
  type?: WalletTransactionType;

  @ApiPropertyOptional({ description: "Only this owner's wallet." })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  userId?: number;

  @ApiPropertyOptional({ description: 'Inclusive, ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @ApiPropertyOptional({ description: 'Exclusive, ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
