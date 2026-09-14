import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { marked } from 'marked';
import { Model } from 'mongoose';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import { CHAT_EXPORT_PREFIX, MinioService } from '../minio/minio.service';
import { ChatMessage } from './schemas/chat-message.schema';

const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// Model chèn marker "[[n]]" ngay tại chỗ trích dẫn để FE hiện số bấm được
// (xem CITATION_MARKER_RE/remarkCitationRefs ở chat-interface.tsx) — người
// dùng xuất file ra để dùng bên ngoài app thì mấy con số nội bộ này vô nghĩa,
// bóc y hệt cách handleCopyMessage (chat-interface.tsx) làm trước khi copy.
const CITATION_MARKER_RE = /\[\[(\d+)\]\]/g;

@Injectable()
export class ChatMessageExportService {
  constructor(
    private readonly chatSessionService: ChatSessionService,
    private readonly documentConversionService: DocumentConversionService,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  // Sinh 1 file .docx MỚI từ nội dung markdown của câu trả lời AI (không lưu
  // lại/tái dùng giữa các lần bấm — xem CHAT_EXPORT_PREFIX ở MinioService,
  // object tự hết hạn sau 1 ngày) rồi trả URL công khai trỏ vào domain
  // Backend, y hệt cơ chế getViewUrl của ChatAttachmentService/DocumentService
  // (Google Docs Viewer/trình duyệt cần URL truy cập được từ Internet, MinIO
  // tự host không có domain public).
  async getExportUrl(
    userId: number,
    sessionId: number,
    messageId: string,
    expiresInSeconds = 60 * 5,
  ): Promise<string> {
    const session = await this.chatSessionService.getSessionForUser(
      sessionId,
      userId,
    );

    const message = await this.chatMessageModel.findOne({
      _id: messageId,
      sessionId,
    });
    if (!message) {
      throw new NotFoundException('Message not found');
    }
    // Chỉ xuất câu trả lời AI — câu hỏi của user không có gì để "xuất tài
    // liệu", nút này chỉ hiện ở message role="assistant" bên FE (xem
    // chat-interface.tsx).
    if (message.role !== 'assistant') {
      throw new BadRequestException('Only AI answers can be exported');
    }

    const html = this.buildExportHtml(message.content);
    const buffer = await this.documentConversionService.convertHtmlToDocx(html);

    const fileName = `${this.buildFileNameBase(session.title, message.id)}.docx`;
    const objectKey = `${CHAT_EXPORT_PREFIX}${userId}/${randomUUID()}.docx`;
    await this.minioService.uploadBuffer({
      objectKey,
      buffer,
      mimeType: DOCX_MIME_TYPE,
    });

    const token = this.minioService.signFileAccessToken(
      { objectKey, fileName },
      expiresInSeconds,
    );
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');

    return `${backendPublicUrl}/chats/messages/export/raw-file?token=${token}`;
  }

  // Dùng bởi ChatMessageExportPublicController.getRawFile — cùng lý do với
  // ChatAttachmentService.getObjectKeyForToken: route public không có
  // JwtAuthGuard (trình duyệt điều hướng thẳng/Google Docs Viewer fetch
  // không gửi kèm header Authorization được), chữ ký + hạn dùng ngắn của
  // token là lớp bảo vệ duy nhất, không cần xác thực lại session hiện tại.
  getExportForToken(token: string): { objectKey: string; fileName: string } {
    try {
      return this.minioService.verifyFileAccessToken<{
        objectKey: string;
        fileName: string;
      }>(token);
    } catch {
      throw new ForbiddenException('Invalid or expired token');
    }
  }

  private buildExportHtml(content: string): string {
    const withoutCitationMarkers = content
      .replace(CITATION_MARKER_RE, '')
      .replace(/[ \t]{2,}/g, ' ');
    const body = marked.parse(withoutCitationMarkers, { async: false });

    // charset khai rõ trong <head> — bắt buộc để LibreOffice giữ đúng dấu
    // tiếng Việt lúc convert, thiếu dòng này dễ ra chữ lỗi font/dấu.
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${body}</body></html>`;
  }

  // Tên session (do AI tự đặt/người dùng đổi) là mô tả có ý nghĩa nhất cho
  // file xuất ra — sanitize bỏ ký tự không hợp lệ trong tên file (giữ chữ có
  // dấu, số, khoảng trắng, gạch ngang/dưới), rơi về tên chung chung kèm
  // messageId nếu title rỗng/toàn ký tự bị lọc (vd session chưa đặt tên).
  private buildFileNameBase(title: string | null, messageId: string): string {
    const sanitized = (title ?? '')
      .replace(/[/\\?%*:|"<>]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');

    return sanitized || `cau-tra-loi-${messageId}`;
  }
}
