import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PageOptionsDto, SortOrder } from 'src/common/pagination';

export enum UserStatusFilter {
  ACTIVE = 'active',
  LOCKED = 'locked',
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

  @ApiPropertyOptional({
    enum: SortOrder,
    description: 'Sort by name; omit to sort by newest first',
  })
  @IsOptional()
  @IsEnum(SortOrder)
  nameSortOrder?: SortOrder;
}
