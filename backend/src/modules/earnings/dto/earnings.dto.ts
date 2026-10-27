import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { SettlementStatus } from '../../consultation/enums/consultation.enums';

export class QueryEarningsDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: SettlementStatus,
    description: 'Only this settlement state; all of them by default.',
  })
  @IsOptional()
  @IsEnum(SettlementStatus)
  settlementStatus?: SettlementStatus;
}
