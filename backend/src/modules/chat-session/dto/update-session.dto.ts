import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';
import { t } from 'src/i18n/messages';

export class UpdateSessionDto {
  @ApiProperty({ description: 'Chat session title', required: false })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: () => t('validation.sessionTitleRequired') })
  title?: string;

  @ApiProperty({
    description: 'Pinned status of the chat session',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean;
}
