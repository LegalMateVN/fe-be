import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { DocumentRelationType } from '../enums/documentRelationType.enum';

export class DocumentRelationInputDto {
  @ApiProperty({ description: 'Id of the older document', example: 12 })
  @IsInt()
  @Min(1)
  documentId: number;

  @ApiProperty({ enum: DocumentRelationType })
  @IsEnum(DocumentRelationType)
  type: DocumentRelationType;
}

// Multipart (upload) sends the list as a JSON string; JSON (edit) sends
// the array itself. Anything unparsable is left as is so @IsArray rejects it.
const parseRelations = ({ value }: { value: unknown }): unknown => {
  let parsed = value;
  if (typeof value === 'string') {
    if (value.trim() === '') return [];
    try {
      parsed = JSON.parse(value);
    } catch {
      return value;
    }
  }
  return Array.isArray(parsed)
    ? parsed.map((item: unknown) =>
        item && typeof item === 'object'
          ? plainToInstance(DocumentRelationInputDto, item)
          : item,
      )
    : parsed;
};

// "Liên kết văn bản cũ": the older documents this one replaces or amends.
// On edit, when sent, it replaces the whole list (an empty list removes
// every link); when missing, the links are left as they are.
export class DocumentRelationsDto {
  @ApiPropertyOptional({
    type: [DocumentRelationInputDto],
    description:
      'Older documents this one replaces or amends (multipart: a JSON string)',
  })
  @Transform(parseRelations)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  relations?: DocumentRelationInputDto[];
}
