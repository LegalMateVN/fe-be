import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PageOptionsDto, SortOrder } from 'src/common/pagination';
import { DocumentIngestionStatus } from '../enums/documentIngestionStatus.enum';

export { SortOrder };

export enum DocumentFileType {
  PDF = 'PDF',
  DOCX = 'DOCX',
  TXT = 'TXT',
}

export enum DocumentDeletedFilter {
  ACTIVE = 'active',
  DELETED = 'deleted',
}

export enum DocumentSortBy {
  TITLE = 'title',
  ORIGINAL_FILE_NAME = 'originalFileName',
  SIZE = 'size',
  UPLOADED_AT = 'uploadedAt',
}

export class QueryDocumentDto extends PageOptionsDto {
  @ApiPropertyOptional({
    description: 'Search documents by title (accent-insensitive)',
    example: 'dan su',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: DocumentIngestionStatus })
  @IsOptional()
  @IsEnum(DocumentIngestionStatus)
  status?: DocumentIngestionStatus;

  @ApiPropertyOptional({ enum: DocumentFileType })
  @IsOptional()
  @IsEnum(DocumentFileType)
  fileType?: DocumentFileType;

  @ApiPropertyOptional({
    enum: DocumentDeletedFilter,
    description: 'Filter by soft-delete state; omit to show both',
  })
  @IsOptional()
  @IsEnum(DocumentDeletedFilter)
  deletedFilter?: DocumentDeletedFilter;

  @ApiPropertyOptional({
    enum: DocumentSortBy,
    default: DocumentSortBy.UPLOADED_AT,
  })
  @IsOptional()
  @IsEnum(DocumentSortBy)
  sortBy?: DocumentSortBy;

  @ApiPropertyOptional({ enum: SortOrder, default: SortOrder.DESC })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;
}
