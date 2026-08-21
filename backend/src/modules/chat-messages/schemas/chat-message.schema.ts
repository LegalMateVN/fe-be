import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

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

  // Chưa dùng tới ở tuần này — dự phòng sẵn cho khi AI Service trả về
  // trích dẫn nguồn luật (Điều/Khoản/Điểm) kèm câu trả lời.
  @Prop({ type: [Object], required: false, default: null })
  citations: Record<string, any>[] | null;

  @Prop({ type: Object, required: false, default: null })
  tokenUsage: TokenUsage | null;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);
