import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { AiService } from '../ai/ai.service';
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
  // 3 field dưới đây tới từ bước resolve NGAY SAU upload (xem
  // AiService.resolveAttachment) — FE giữ lại, gửi kèm nguyên văn lúc Send
  // (CreateMessageDto.attachments[].extractedText) để AI service khỏi phải
  // tải+parse/OCR lại lần nữa.
  extractedText: string | null;
  isImage: boolean;
  // Lỗi ĐỌC NỘI DUNG (file hỏng/không parse được) — KHÔNG chặn đính kèm,
  // chỉ để FE hiện cảnh báo nhẹ trên chip (khác lỗi validate mime/size ở
  // trên, những lỗi đó throw BadRequestException chặn hẳn upload).
  error: string | null;
}

@Injectable()
export class ChatAttachmentService {
  constructor(
    private readonly minioService: MinioService,
    private readonly aiService: AiService,
  ) {}

  // Upload lên Minio (prefix "staging" — chưa chắc đã có session thật lúc
  // này, vd đang ở màn "cuộc trò chuyện mới") + resolve (tải+parse/OCR)
  // NGAY LẬP TỨC, không đợi người dùng bấm Send — xem plan
  // "eager upload + resolve". KHÔNG tạo Document entity, KHÔNG gọi
  // aiService.ingestDocument (2 việc đó dành riêng cho ingestion tài liệu
  // luật chính thức của admin, không liên quan file đính kèm chat).
  // Metadata trả về chỉ thực sự được gắn vào 1 ChatMessage khi người dùng
  // bấm gửi (xem CreateMessageDto.attachments) — nếu không gửi, object mồ
  // côi trên Minio chấp nhận được ở bản v1 này (không có bước dọn dẹp).
  async uploadAttachment(
    userId: number,
    file: Express.Multer.File,
  ): Promise<ChatAttachmentMetadata> {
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
    const objectKey = `chat-attachments/staging/${userId}/${randomUUID()}${extension}`;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    // Lỗi ở bước resolve (AI service down/mất mạng) KHÔNG được làm hỏng cả
    // upload — file đã lên Minio thành công rồi, chỉ là chưa đọc được nội
    // dung ngay; vẫn coi là "ready" (FE hiện cảnh báo nhẹ), người dùng vẫn
    // gửi được, AI service sẽ tự đọc lại lúc đó (fallback, xem
    // AttachmentInput.resolved_text = null).
    let extractedText: string | null = null;
    let isImage = file.mimetype.startsWith('image/');
    let error: string | null = null;
    try {
      const resolved = await this.aiService.resolveAttachment(
        objectKey,
        file.originalname,
        file.mimetype,
      );
      extractedText = resolved.extracted_text;
      isImage = resolved.is_image;
      error = resolved.error;
    } catch (resolveError: any) {
      error = resolveError?.message || 'Could not read file content in advance';
    }

    return {
      objectKey,
      fileName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      extractedText,
      isImage,
      error,
    };
  }

  // Dùng để hiện lại ảnh/file đính kèm trong bong bóng chat SAU KHI reload
  // (lúc gửi FE tự hiện bằng blob URL cục bộ — xem chat-interface.tsx —
  // nhưng blob đó không sống sót qua reload, chỉ còn objectKey trong lịch sử
  // load từ BE). objectKey LUÔN có dạng "chat-attachments/staging/{userId}/..."
  // (xem uploadAttachment) — check tiền tố này là đủ để xác định quyền sở
  // hữu, không cần tra DB: mỗi user chỉ có thể xem lại chính file mình đã
  // upload, không đoán được objectKey của người khác (UUID ngẫu nhiên).
  async getViewUrl(userId: number, objectKey: string): Promise<string> {
    if (!objectKey) {
      throw new BadRequestException('objectKey is required');
    }

    const ownPrefix = `chat-attachments/staging/${userId}/`;
    if (!objectKey.startsWith(ownPrefix)) {
      throw new ForbiddenException('Not allowed to view this attachment');
    }

    return this.minioService.getPresignedGetUrl(objectKey, 60 * 5);
  }
}
