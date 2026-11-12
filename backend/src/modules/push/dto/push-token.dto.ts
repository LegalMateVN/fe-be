import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PushPlatform } from '../entities/push-token.entity';

export class RegisterPushTokenDto {
  // The FCM registration token of this install.
  @ApiProperty({ example: 'fcm-registration-token' })
  @IsString()
  @MinLength(20)
  @MaxLength(4096)
  token: string;

  @ApiProperty({ enum: PushPlatform })
  @IsEnum(PushPlatform)
  platform: PushPlatform;

  @ApiProperty({ required: false, enum: ['vi', 'en'] })
  @IsOptional()
  @IsIn(['vi', 'en'])
  language?: string;
}

export class RemovePushTokenDto {
  @ApiProperty({ example: 'fcm-registration-token' })
  @IsString()
  @MinLength(20)
  @MaxLength(4096)
  token: string;
}
