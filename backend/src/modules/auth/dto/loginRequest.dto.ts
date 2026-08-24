import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';

export class LoginRequestDto {
  @ApiProperty({
    description: 'Registered email address',
    example: 'hung.nguyen@example.com',
  })
  @IsNotEmpty({ message: 'Email là bắt buộc' })
  email: string;

  @ApiProperty({
    description: 'Account password',
    example: 'Password123@',
  })
  @IsNotEmpty({ message: 'Mật khẩu là bắt buộc' })
  password: string;
}
