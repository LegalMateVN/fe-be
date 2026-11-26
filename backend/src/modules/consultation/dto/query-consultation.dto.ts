import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import {
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from '../enums/consultation.enums';

// upcoming = booked but not started (requested, confirmed), soonest first;
// in_progress = on right now; awaiting_summary = over, the outcome still
// to come, the longest-waiting first; past = everything that ended, the
// one that ended last first.
export enum ClientConsultationTab {
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  AWAITING_SUMMARY = 'awaiting_summary',
  PAST = 'past',
}

export class QueryClientConsultationsDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: ClientConsultationTab,
    default: ClientConsultationTab.UPCOMING,
  })
  @IsOptional()
  @IsEnum(ClientConsultationTab)
  tab?: ClientConsultationTab;
}

// requests = waiting for the lawyer's answer, most urgent first; upcoming =
// accepted, soonest first; in_progress = running now, soonest first (as the
// client's tabs); awaiting_summary = the outcomes still to write, the
// longest-waiting first; past = latest first.
export enum LawyerConsultationTab {
  REQUESTS = 'requests',
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  AWAITING_SUMMARY = 'awaiting_summary',
  PAST = 'past',
}

export class QueryLawyerConsultationsDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: LawyerConsultationTab,
    default: LawyerConsultationTab.REQUESTS,
  })
  @IsOptional()
  @IsEnum(LawyerConsultationTab)
  tab?: LawyerConsultationTab;

  // instant + tab=requests is what the "incoming request" dialog asks for.
  @ApiPropertyOptional({ enum: ConsultationMode })
  @IsOptional()
  @IsEnum(ConsultationMode)
  mode?: ConsultationMode;
}

// all = every consultation, newest booking first; overdue = in progress
// past its end with no outcome, longest overdue first (the admin's queue).
export enum AdminConsultationTab {
  ALL = 'all',
  OVERDUE = 'overdue',
}

export class QueryAdminConsultationsDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: AdminConsultationTab,
    default: AdminConsultationTab.ALL,
  })
  @IsOptional()
  @IsEnum(AdminConsultationTab)
  tab?: AdminConsultationTab;

  @ApiPropertyOptional({ enum: ConsultationStatus })
  @IsOptional()
  @IsEnum(ConsultationStatus)
  status?: ConsultationStatus;

  @ApiPropertyOptional({ enum: SettlementStatus })
  @IsOptional()
  @IsEnum(SettlementStatus)
  settlementStatus?: SettlementStatus;

  @ApiPropertyOptional({ enum: ConsultationMode })
  @IsOptional()
  @IsEnum(ConsultationMode)
  mode?: ConsultationMode;

  @ApiPropertyOptional({
    description:
      "The client's or the lawyer's name or email, or the consultation's slug",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Starts at or after; ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @ApiPropertyOptional({ description: 'Starts before; ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
