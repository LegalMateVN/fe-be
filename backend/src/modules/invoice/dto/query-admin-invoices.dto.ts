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
import { InvoiceStatus } from '../enums/invoice.enums';

// The filters of the admin's invoice list; the summary takes the same ones
// (the page and limit aside).
export class QueryAdminInvoicesDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: InvoiceStatus })
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @ApiPropertyOptional({
    description:
      "The buyer's name or email, the invoice number, or its lookup code",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Issued at or after; ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @ApiPropertyOptional({ description: 'Issued before; ISO 8601.' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
