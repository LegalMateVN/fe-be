import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { DocumentValidityDto } from './document-validity.dto';

export class CreateDocumentDto extends DocumentValidityDto {
  @ApiProperty({
    description: 'Display title of the legal document',
    example: 'Bo luat Dan su 2015',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Title is required' })
  @MaxLength(255, { message: 'Title must not exceed 255 characters' })
  title: string;
}
