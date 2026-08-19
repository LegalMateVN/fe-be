import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    description: 'Full name of the user',
    example: 'Nguyen Duc Hung',
  })
  @IsNotEmpty({ message: 'Name is required' })
  @MinLength(4, { message: 'Name must be at least 4 characters long' })
  name: string;

  @ApiProperty({
    description: 'Unique login email',
    example: 'hung.nguyen@example.com',
  })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @ApiProperty({
    description: 'Vietnamese phone number',
    example: '0912345678',
  })
  @IsPhoneNumber('VN', {
    message: 'Phone number must be a valid Vietnamese phone number',
  })
  @IsNotEmpty({ message: 'Phone is required' })
  phone: string;

  @ApiProperty({
    description: 'Account password, stored as a bcrypt hash',
    example: 'StrongPassword123@',
  })
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  password: string;

  @ApiProperty({
    description: 'Birth date in ISO format',
    example: '2004-09-13',
  })
  @IsDateString({}, { message: 'Date of birth must be a valid ISO date' })
  @IsNotEmpty({ message: 'Date of birth is required' })
  dateOfBirth: string;
}
