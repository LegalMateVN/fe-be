import {
  IsDateString,
  IsOptional,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @MinLength(4, { message: 'Tên phải có ít nhất 4 ký tự' })
  name?: string;

  @IsOptional()
  @IsPhoneNumber('VN', {
    message: 'Số điện thoại phải là số điện thoại Việt Nam hợp lệ',
  })
  phone?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày sinh phải là ngày ISO hợp lệ' })
  dateOfBirth?: string;
}
