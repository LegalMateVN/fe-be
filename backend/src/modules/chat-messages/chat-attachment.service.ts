import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { t } from '../../i18n/messages';
import { AiService } from '../ai/ai.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import {
  CHAT_ATTACHMENT_COMMITTED_PREFIX,
  CHAT_ATTACHMENT_STAGING_PREFIX,
  MinioService,
} from '../minio/minio.service';
import { AttachmentDto } from './dto/create-message.dto';

// Trong ALLOWED_MIME_TYPES bên dưới, chỉ DOCX là không có engine xem sẵn
// trong trình duyệt (khác PDF/TXT/ảnh) — cần convert sang PDF qua
// DocumentConversionService (LibreOffice) trước khi FE hiển thị được, giống
// hệt cách DocumentModule làm cho tài liệu luật đã ingest.
const DOCX_EXTENSION = '.docx';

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
    private readonly configService: ConfigService,
    private readonly documentConversionService: DocumentConversionService,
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
    const objectKey = `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/${randomUUID()}${extension}`;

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
  // load từ BE). objectKey luôn có dạng "<prefix>/{userId}/..." (staging nếu
  // tin nhắn chưa gửi xong lúc FE gọi, committed nếu đã gửi — xem
  // commitAttachments) — check tiền tố + userId là đủ để xác định quyền sở
  // hữu, không cần tra DB: mỗi user chỉ có thể xem lại chính file mình đã
  // upload, không đoán được objectKey của người khác (UUID ngẫu nhiên).
  private assertOwnsObjectKey(userId: number, objectKey: string): void {
    // File có thể còn ở staging (chưa gửi/đang gửi) hoặc đã commit (gửi
    // thành công, xem commitAttachments) — chấp nhận cả 2 vị trí, miễn đúng
    // userId trong path.
    const ownedPrefixes = [
      `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/`,
      `${CHAT_ATTACHMENT_COMMITTED_PREFIX}${userId}/`,
    ];
    if (!ownedPrefixes.some((prefix) => objectKey.startsWith(prefix))) {
      throw new ForbiddenException('Not allowed to view this attachment');
    }
  }

  // Trả về URL trỏ vào domain Backend (không phải MinIO — xem
  // MinioService.signFileAccessToken) để FE mở lại được file/ảnh đính kèm
  // sau khi reload trang, không cần domain public riêng cho MinIO.
  getViewUrl(userId: number, objectKey: string): string {
    if (!objectKey) {
      throw new BadRequestException('objectKey is required');
    }

    this.assertOwnsObjectKey(userId, objectKey);

    const token = this.minioService.signFileAccessToken({ objectKey }, 60 * 5);
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');

    return `${backendPublicUrl}/chats/attachments/raw-file?token=${token}`;
  }

  // Dùng bởi ChatAttachmentPublicController.getRawFile — token chỉ xác nhận
  // "ai đó đã từng sở hữu quyền xem objectKey này lúc gọi getViewUrl", không
  // xác thực lại session hiện tại (route này không có JwtAuthGuard, xem
  // comment ở controller) nên KHÔNG gọi lại assertOwnsObjectKey ở đây — chữ
  // ký + hạn dùng ngắn của token đã là lớp bảo vệ duy nhất và đủ dùng, y hệt
  // presigned URL của MinIO trước đây.
  getObjectKeyForToken(token: string): string {
    try {
      return this.minioService.verifyFileAccessToken<{ objectKey: string }>(
        token,
      ).objectKey;
    } catch {
      throw new ForbiddenException('Invalid or expired token');
    }
  }

  // Dùng bởi ChatAttachmentPublicController.getRawFile — DOCX convert sang
  // PDF ngay lúc phục vụ (không cache lại vào MinIO như displayObjectKey của
  // DocumentModule, vì đây là file đính kèm chat, không có bảng riêng để lưu
  // key đã convert) để FE dùng chung PdfCitationViewer thay vì docx-preview.
  // Các loại khác (PDF/ảnh/TXT) trả thẳng, không convert gì.
  async getDisplayContent(
    objectKey: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    if (extname(objectKey).toLowerCase() !== DOCX_EXTENSION) {
      const buffer = await this.minioService.getObjectBuffer(objectKey);
      const contentType =
        (await this.minioService.getObjectContentType(objectKey)) ??
        'application/octet-stream';
      return { buffer, contentType };
    }

    const original = await this.minioService.getObjectBuffer(objectKey);
    const pdfBuffer = await this.documentConversionService.convertToPdf(
      original,
      DOCX_EXTENSION,
    );
    return { buffer: pdfBuffer, contentType: 'application/pdf' };
  }

  // "Chốt" các attachment của 1 tin nhắn NGAY LÚC gửi thành công — move từng
  // file ra khỏi CHAT_ATTACHMENT_STAGING_PREFIX (nơi lifecycle rule sẽ tự xoá
  // theo tuổi, xem MinioService.onModuleInit) sang
  // CHAT_ATTACHMENT_COMMITTED_PREFIX (vĩnh viễn, không bị lifecycle đụng tới).
  // PHẢI gọi hàm này TRƯỚC khi lưu ChatMessage và TRƯỚC khi gọi AI service
  // cho lượt này — cả 2 nơi đó đều cần objectKey ĐÍCH (đã move), không phải
  // objectKey staging gốc (nếu không, AI service sẽ tải file ở vị trí cũ và
  // 1 khi lifecycle dọn staging, ảnh trong lịch sử tin nhắn cũ sẽ vỡ dù đã
  // gửi thành công).
  //
  // objectKey không thuộc đúng prefix staging của CHÍNH user này bị từ chối
  // luôn (ForbiddenException) — chặn việc 1 user cố gắn objectKey của người
  // khác (hoặc tài liệu admin ở prefix "documents/") vào tin nhắn của mình.
  //
  // Nguồn không còn tồn tại (bị lifecycle dọn vì để quá lâu không gửi) khiến
  // MinioService.moveObject ném lỗi code "NoSuchKey" — bắt lại đây, báo
  // BadRequestException với message dịch sẵn (t('chat.attachmentExpired'))
  // để FE hiện đúng "File ... đã hết hạn, vui lòng gửi lại" thay vì lỗi hệ
  // thống chung chung.
  async commitAttachments(
    userId: number,
    attachments: AttachmentDto[],
  ): Promise<AttachmentDto[]> {
    const ownPrefix = `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/`;

    // Kiểm tra quyền sở hữu + sự tồn tại của TẤT CẢ file TRƯỚC KHI move bất kỳ
    // file nào — 1 tin nhắn có thể đính kèm nhiều file (tối đa
    // MAX_ATTACHMENTS_PER_MESSAGE), nếu move tuần tự rồi mới phát hiện file
    // thứ 2-3 hết hạn, các file move trước đó sẽ mồ côi ở
    // CHAT_ATTACHMENT_COMMITTED_PREFIX: không message nào tham chiếu (vì
    // toàn bộ request fail, message chưa kịp lưu), mà cũng không còn bị
    // lifecycle rule dọn (đã ra khỏi phạm vi staging). Validate hết trước rồi
    // mới move không triệt để 100% (vẫn còn khoảng hở nhỏ giữa lúc check và
    // lúc move thật nếu 2 request tình cờ đụng nhau), nhưng thu hẹp đáng kể
    // khả năng dính race này so với move tuần tự từng file.
    for (const attachment of attachments) {
      if (!attachment.objectKey.startsWith(ownPrefix)) {
        throw new ForbiddenException('Not allowed to attach this file');
      }

      const exists = await this.minioService.objectExists(attachment.objectKey);
      if (!exists) {
        throw new BadRequestException(
          t('chat.attachmentExpired', { fileName: attachment.fileName }),
        );
      }
    }

    const committed: AttachmentDto[] = [];
    for (const attachment of attachments) {
      const destObjectKey =
        CHAT_ATTACHMENT_COMMITTED_PREFIX +
        attachment.objectKey.slice(CHAT_ATTACHMENT_STAGING_PREFIX.length);

      try {
        await this.minioService.moveObject(
          attachment.objectKey,
          destObjectKey,
        );
      } catch (error: any) {
        if (error?.code === 'NoSuchKey') {
          throw new BadRequestException(
            t('chat.attachmentExpired', { fileName: attachment.fileName }),
          );
        }
        throw error;
      }

      committed.push({ ...attachment, objectKey: destObjectKey });
    }

    return committed;
  }
}
