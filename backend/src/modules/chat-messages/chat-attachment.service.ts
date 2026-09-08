import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { MinioService } from '../minio/minio.service';

// File văn bản (tái dùng đúng 3 loại DocumentModule đã hỗ trợ ingestion —
// xem document.service.ts) + ảnh phổ biến (Gemini đọc trực tiếp, không OCR —
// xem ai/src/services/generation_service.py::_build_contents).
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

// Cùng ngưỡng với DocumentModule — an toàn dưới giới hạn inline data ~20MB
// của Gemini kể cả sau khi base64 hoá (+33%).
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export interface ChatAttachmentMetadata {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
}

@Injectable()
export class ChatAttachmentService {
  constructor(
    private readonly minioService: MinioService,
    private readonly chatSessionService: ChatSessionService,
  ) {}

  // Chỉ upload lên Minio + trả metadata — KHÔNG tạo Document entity, KHÔNG
  // gọi aiService.ingestDocument (2 việc đó dành riêng cho ingestion tài
  // liệu luật chính thức của admin, không liên quan file đính kèm chat).
  // Metadata trả về chỉ thực sự được lưu vào 1 ChatMessage khi người dùng
  // bấm gửi (xem CreateMessageDto.attachments) — nếu không gửi, object mồ
  // côi trên Minio chấp nhận được ở bản v1 này.
  async uploadAttachment(
    sessionId: number,
    userId: number,
    file: Express.Multer.File,
  ): Promise<ChatAttachmentMetadata> {
    // Cùng kiểu kiểm tra quyền sở hữu session như mọi endpoint khác của
    // ChatMessagesController (xem chat-messages.service.ts) — chặn upload
    // vào 1 session không phải của mình.
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    if (!file) {
      throw new BadRequestException('File is required');
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Only PDF, DOCX, TXT, or common image files are allowed',
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File size must not exceed 10MB');
    }

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `chat-attachments/${sessionId}/${randomUUID()}${extension}`;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    return {
      objectKey,
      fileName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    };
  }
}
