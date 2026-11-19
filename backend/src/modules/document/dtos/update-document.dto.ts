import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DocumentRelationsDto } from './document-relation.dto';
import { DocumentValidityDto } from './document-validity.dto';

// Edits a document's title and/or validity. Only the fields sent change.
export class UpdateDocumentDto extends IntersectionType(
  DocumentValidityDto,
  DocumentRelationsDto,
) {
  @ApiPropertyOptional({
    description: 'New display title of the legal document',
    example: 'Bo luat Dan su 2015 - ban cap nhat',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Title is required' })
  @MaxLength(255, { message: 'Title must not exceed 255 characters' })
  title?: string;
}
