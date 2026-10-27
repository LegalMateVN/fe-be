import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';

// upcoming = not over yet (requested, confirmed, in progress), soonest
// first; past = everything that ended, latest first.
export enum ClientConsultationTab {
  UPCOMING = 'upcoming',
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
// accepted or in progress, soonest first; past = latest first.
export enum LawyerConsultationTab {
  REQUESTS = 'requests',
  UPCOMING = 'upcoming',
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
}
