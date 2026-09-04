import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Citation } from '../../ai/ai.service';

// Chỉ tin nhắn role="assistant" mới có usage thật (mỗi lượt hỏi-đáp tốn
// token ở các bước AI service xử lý câu hỏi + sinh câu trả lời — gắn vào
// message của AI vì đó là nơi "chốt" kết quả một lượt, tin nhắn user không
// tự nó tốn token). Đơn vị token của prompt/completion/total, còn
// embeddingCharacters là số ký tự tính phí ở bước embedding (API Gemini
// không trả token count cho embedding, chỉ trả character count).
export class TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  embeddingCharacters: number;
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

  // Ngôn ngữ AI service phát hiện được cho lượt hỏi-đáp này (vd "Vietnamese",
  // "English") — FE dùng để hiện đúng chữ "Nguồn"/"Source" theo ngôn ngữ CÂU
  // TRẢ LỜI, không phải theo ngôn ngữ giao diện đang chọn (2 cái có thể khác
  // nhau, vd giao diện tiếng Việt nhưng người dùng hỏi bằng tiếng Anh).
  @Prop({ type: String, required: false, default: null })
  language: string | null;

  @Prop({ type: Object, required: false, default: null })
  tokenUsage: TokenUsage | null;

  // Thời gian (ms) từ lúc gọi AI service tới lúc nhận đủ câu trả lời — đo ở
  // NestJS (bọc quanh lời gọi sang AI service) vì AI service hiện chỉ log
  // latency ra file cục bộ (xem ai/src/services/node_metrics_service.py),
  // không trả field này qua API. null cho các message tạo trước khi field
  // này tồn tại, hoặc message lưu dở khi người dùng bấm Dừng.
  @Prop({ type: Number, required: false, default: null })
  responseTimeMs: number | null;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);
