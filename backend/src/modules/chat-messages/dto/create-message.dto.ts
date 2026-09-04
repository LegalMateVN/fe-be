import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

export class CreateMessageDto {
  @ApiProperty({
    enum: MessageRole,
    description: 'Role: user or assistant',
  })
  @IsEnum(MessageRole)
  @IsNotEmpty()
  role: MessageRole;

  @ApiProperty({ description: 'Message content' })
  @IsString()
  @IsNotEmpty()
  content: string;

  // Id trong bảng ThinkingLevels (admin CRUD được — không còn 1 enum cố
  // định 3 giá trị). Optional: không gửi, hoặc gửi id không hợp lệ/đã bị
  // vô hiệu hoá, đều tự rơi về mức mặc định — xem
  // ThinkingLevelService.resolveForRequest().
  @ApiProperty({
    description:
      'Id mức độ suy nghĩ (bảng ThinkingLevels) — bỏ trống để dùng mức mặc định',
    required: false,
  })
  @IsInt()
  @IsOptional()
  thinkingLevelId?: number;
}
