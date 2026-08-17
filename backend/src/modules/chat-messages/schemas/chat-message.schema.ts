import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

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
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);
