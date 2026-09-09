import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Citation } from '../../ai/ai.service';

// Chỉ tin nhắn role="assistant" mới có usage thật (mỗi lượt hỏi-đáp tốn
// token ở các bước AI service xử lý câu hỏi + sinh câu trả lời — gắn vào
// message của AI vì đó là nơi "chốt" kết quả một lượt, tin nhắn user không
// tự nó tốn token). answerTokens = token câu trả lời hiển thị, thinkingTokens
// = token model dùng để "suy nghĩ" nội bộ (Gemini thinking_config, không
// hiện trong answer nhưng vẫn tính phí) — 2 field KHÔNG chồng lấn, cộng lại
// vẫn lệch với totalTokens một chút vì còn promptTokens. embeddingCharacters
// là số ký tự tính phí ở bước embedding (API Gemini không trả token count
// cho embedding, chỉ trả character count).
export class TokenUsage {
  promptTokens: number;
  answerTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  embeddingCharacters: number;
}

// Snapshot metadata của 1 file đính kèm — objectKey trỏ tới Minio (bucket
// dùng chung), KHÔNG lưu nội dung file trong Mongo. Chỉ có ở message
// role="user" (xem ChatMessagesService.addMessage/addMessageStream).
export class ChatAttachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
}

@Schema({ timestamps: true })
export class ChatMessage extends Document {
  // Trỏ về bảng ChatSessions bên Postgres (không có FK thật, chỉ là số id)
  @Prop({ required: true })
  sessionId: number;

  @Prop({ required: true, enum: ['user', 'assistant'] })
  role: string;

  @Prop({ required: true })
  content: string;

  // Trích dẫn nguồn luật (Điều/Khoản/Điểm) AI service xác định model thực
  // sự dùng để trả lời — xem ChatMessagesService.
  @Prop({ type: [Object], required: false, default: null })
  citations: Citation[] | null;

  // File/ảnh người dùng đính kèm khi gửi tin nhắn này — xem ChatAttachment.
  @Prop({ type: [Object], required: false, default: null })
  attachments: ChatAttachment[] | null;

  // Ngôn ngữ AI service phát hiện được cho lượt hỏi-đáp này (vd "Vietnamese",
  // "English") — FE dùng để hiện đúng chữ "Nguồn"/"Source" theo ngôn ngữ CÂU
  // TRẢ LỜI, không phải theo ngôn ngữ giao diện đang chọn (2 cái có thể khác
  // nhau, vd giao diện tiếng Việt nhưng người dùng hỏi bằng tiếng Anh).
  @Prop({ type: String, required: false, default: null })
  language: string | null;

  @Prop({ type: Object, required: false, default: null })
  tokenUsage: TokenUsage | null;

  // Mức "suy nghĩ" người dùng chọn khi gửi câu hỏi này — chỉ có ở message
  // role="assistant", null cho message user hoặc message cũ trước khi tính
  // năng này tồn tại. thinkingLevelId trỏ về bảng ThinkingLevels (Postgres,
  // admin CRUD được — xem ThinkingLevelModule); 2 field label là SNAPSHOT
  // tên hiển thị tại thời điểm gửi (cả 2 ngôn ngữ, vì backend không biết
  // locale hiển thị của client), không phải join sống — admin đổi tên/xoá
  // mức sau này không làm đổi ngược tên đã hiển thị ở message cũ.
  @Prop({ type: Number, required: false, default: null })
  thinkingLevelId: number | null;

  @Prop({ type: String, required: false, default: null })
  thinkingLevelLabelVi: string | null;

  @Prop({ type: String, required: false, default: null })
  thinkingLevelLabelEn: string | null;

  // Thời gian (ms) từ lúc gọi AI service tới lúc nhận đủ câu trả lời — đo ở
  // NestJS (bọc quanh lời gọi sang AI service) vì AI service hiện chỉ log
  // latency ra file cục bộ (xem ai/src/services/node_metrics_service.py),
  // không trả field này qua API. null cho các message tạo trước khi field
  // này tồn tại, hoặc message lưu dở khi người dùng bấm Dừng.
  @Prop({ type: Number, required: false, default: null })
  responseTimeMs: number | null;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);
