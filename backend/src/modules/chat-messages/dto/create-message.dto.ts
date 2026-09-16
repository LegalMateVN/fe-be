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

// Caps how many files one message can attach — both to avoid bloating
// the Gemini prompt (every attached image/text adds up in one generate
// call), and to prevent abusing bulk uploads hidden behind a single
// message.
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;

// A reference to a file already uploaded via POST /chats/attachments (see
// ChatAttachmentService) — NOT the real file, just the metadata (+
// already-resolved text) returned from that upload step.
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

  // Text already resolved at attach time (see
  // ChatAttachmentService.uploadAttachment, which calls the AI service
  // RIGHT AFTER upload) — when present, the AI service skips
  // downloading+parsing/OCR-ing this file again.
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

  // An id in the ThinkingLevels table (admin CRUD-able — no longer a
  // fixed 3-value enum). Optional: not sending it, or sending an
  // invalid/disabled id, both fall back to the default level — see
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
