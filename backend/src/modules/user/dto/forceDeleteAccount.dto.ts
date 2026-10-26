import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { t } from 'src/i18n/messages';

export class ForceDeleteAccountDto {
  // Written on the ledger row that takes the money out, so there is always
  // a reason next to the amount.
  @ApiProperty({ example: 'Hoàn 250.000đ qua chuyển khoản ngày 26/10' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('user.forceDeleteNoteRequired') })
  @MaxLength(500)
  note: string;
}
