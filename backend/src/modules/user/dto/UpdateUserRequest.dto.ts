import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';
import { IsMinAge } from 'src/common/validators/is-min-age.decorator';

export class UpdateUserDto {
  @IsOptional()
  @MinLength(4, { message: 'Tên phải có ít nhất 4 ký tự' })
  name?: string;

  @IsOptional()
  @IsPhoneNumber('VN', {
    message: 'Số điện thoại phải là số điện thoại Việt Nam hợp lệ',
  })
  phone?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày sinh phải là ngày hợp lệ' })
  @IsMinAge(14, { message: 'Người dùng phải từ 14 tuổi trở lên' })
  dateOfBirth?: string;

  @IsOptional()
  @IsBoolean({ message: 'isActive phải là kiểu boolean' })
  isActive?: boolean;
}
