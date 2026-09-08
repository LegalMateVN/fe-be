import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

// Chặn 1 tin nhắn đính kèm quá nhiều file — vừa tránh phình prompt Gemini
// (mỗi ảnh/văn bản đính kèm đều cộng dồn vào 1 lượt generate), vừa tránh lạm
// dụng upload hàng loạt núp dưới 1 tin nhắn.
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;

// Tham chiếu tới 1 file đã upload sẵn qua POST /chats/attachments (xem
// ChatAttachmentService) — KHÔNG phải file thật, chỉ là metadata (+ text đã
// resolve sẵn) trả về từ bước upload đó.
export class AttachmentDto {
  @ApiProperty({ description: 'Object key trên Minio' })
  @IsString()
  @IsNotEmpty()
  objectKey: string;

  @ApiProperty({ description: 'Tên file gốc' })
  @IsString()
  @IsNotEmpty()
  fileName: string;

  @ApiProperty({ description: 'MIME type' })
  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @ApiProperty({ description: 'Kích thước file (byte)' })
  @IsInt()
  size: number;

  // Text đã resolve sẵn lúc đính kèm (xem
  // ChatAttachmentService.uploadAttachment, gọi AI service NGAY sau upload)
  // — có giá trị thì AI service bỏ qua tải+parse/OCR lại file này.
  @ApiProperty({
    description: 'Text đã trích sẵn lúc đính kèm (bỏ trống nếu là ảnh)',
    required: false,
  })
  @IsString()
  @IsOptional()
  extractedText?: string;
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

  @ApiProperty({
    type: [AttachmentDto],
    description: `File/ảnh đã upload sẵn qua POST .../attachments, đính kèm vào tin nhắn này (tối đa ${MAX_ATTACHMENTS_PER_MESSAGE})`,
    required: false,
  })
  @IsArray()
  @ArrayMaxSize(MAX_ATTACHMENTS_PER_MESSAGE)
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  @IsOptional()
  attachments?: AttachmentDto[];
}
