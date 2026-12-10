import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsPositive,
} from 'class-validator';
import { PageOptionsDto, SortOrder } from 'src/common/pagination';
import { AuditAction, AuditTargetType } from '../enums/audit-log.enums';

export class AuditLogQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ description: 'Only what this staff member did.' })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @IsOptional()
  actorId?: number;

  @ApiPropertyOptional({
    description: "Only the system's own actions (cron, PayOS).",
  })
  @IsIn(['true', 'false'])
  @IsOptional()
  system?: 'true' | 'false';

  @ApiPropertyOptional({ enum: AuditAction })
  @IsEnum(AuditAction)
  @IsOptional()
  action?: AuditAction;

  @ApiPropertyOptional({ enum: AuditTargetType })
  @IsEnum(AuditTargetType)
  @IsOptional()
  targetType?: AuditTargetType;

  @ApiPropertyOptional({ description: "With targetType: one row's history." })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @IsOptional()
  targetId?: number;

  @ApiPropertyOptional({ description: 'From this instant (ISO 8601).' })
  @IsDateString()
  @IsOptional()
  from?: string;

  @ApiPropertyOptional({ description: 'Before this instant (ISO 8601).' })
  @IsDateString()
  @IsOptional()
  to?: string;

  @ApiPropertyOptional({
    enum: SortOrder,
    default: SortOrder.DESC,
    description: 'ASC for a timeline, oldest first.',
  })
  @IsEnum(SortOrder)
  @IsOptional()
  order?: SortOrder;
}
