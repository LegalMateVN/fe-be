import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';
import { IsMinAge } from 'src/common/validators/is-min-age.decorator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';

export class CreateUserDto {
  @ApiProperty({
    description: 'Full name of the user',
    example: 'Nguyen Duc Hung',
  })
  @IsNotEmpty({ message: 'Họ tên là bắt buộc' })
  @MinLength(4, { message: 'Họ tên phải có ít nhất 4 ký tự' })
  name: string;

  @ApiProperty({
    description: 'Unique login email',
    example: 'hung.nguyen@example.com',
  })
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @IsNotEmpty({ message: 'Email là bắt buộc' })
  email: string;

  @ApiProperty({
    description: 'Vietnamese phone number',
    example: '0912345678',
  })
  @IsPhoneNumber('VN', {
    message: 'Số điện thoại phải là số điện thoại Việt Nam hợp lệ',
  })
  @IsNotEmpty({ message: 'Số điện thoại là bắt buộc' })
  phone: string;

  @ApiProperty({
    description: 'Account password, stored as a bcrypt hash',
    example: 'StrongPassword123@',
  })
  @IsNotEmpty({ message: 'Mật khẩu là bắt buộc' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @IsStrongPassword({
    message: 'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  })
  password: string;

  @ApiProperty({
    description: 'Birth date in ISO format',
    example: '2004-09-13',
  })
  @IsDateString({}, { message: 'Ngày sinh phải là ngày hợp lệ' })
  @IsNotEmpty({ message: 'Ngày sinh là bắt buộc' })
  @IsMinAge(14, { message: 'Bạn phải từ 14 tuổi trở lên để đăng ký' })
  dateOfBirth: string;
}
