import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { PageOptionsDto, SortOrder } from 'src/common/pagination';
import { Role } from 'src/global/globalEnum';

export enum UserStatusFilter {
  ACTIVE = 'active',
  LOCKED = 'locked',
  // Soft-deleted accounts waiting for the purge — the other filters (and no
  // filter) never include them.
  DELETED = 'deleted',
}

export class QueryUserDto extends PageOptionsDto {
  @ApiPropertyOptional({
    description: 'Search by name, email, or phone (accent-insensitive)',
    example: 'nguyen',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: UserStatusFilter })
  @IsOptional()
  @IsEnum(UserStatusFilter)
  status?: UserStatusFilter;

  // The list excludes admins regardless, so only these two make sense.
  @ApiPropertyOptional({ enum: [Role.USER, Role.LAWYER] })
  @IsOptional()
  @IsIn([Role.USER, Role.LAWYER])
  role?: Role.USER | Role.LAWYER;

  @ApiPropertyOptional({
    enum: SortOrder,
    description: 'Sort by name; omit to sort by newest first',
  })
  @IsOptional()
  @IsEnum(SortOrder)
  nameSortOrder?: SortOrder;
}
