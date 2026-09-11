import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Readable } from 'stream';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';

export interface IngestDocumentPayload {
  documentId: number;
  objectKey: string;
  originalFileName: string;
  title: string;
}

export interface IngestDocumentResult {
  document_id: number;
  source_file: string;
  object_key: string;
  total_chunks: number;
  postgres_saved: number;
  elasticsearch_saved: number;
  title?: string | null;
  cancelled: boolean;
}

export interface DeleteDocumentChunksResult {
  document_id: number;
  postgres_deleted: number;
  elasticsearch_deleted: number;
}

export interface UpdateDocumentMetadataResult {
  document_id: number;
  title: string;
  postgres_updated: number;
  elasticsearch_updated: number;
}
export interface AskChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

// Tham chiếu file đã upload sẵn lên Minio (không phải bytes) — AI service tự
// tải bằng objectKey (bucket dùng chung, xem chat-attachment.service.ts và
// ai/src/services/minio_service.py), tránh phình payload HTTP giữa 2 service.
export interface AskAttachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  // Text đã resolve sẵn lúc đính kèm (xem
  // chat-attachment.service.ts::uploadAttachment) — có giá trị thì AI
  // service bỏ qua tải+parse/OCR lại (xem AttachmentInput.resolved_text bên
  // AI service). Không áp dụng cho ảnh.
  extractedText?: string;
}

export interface ResolveAttachmentResult {
  file_name: string;
  mime_type: string;
  is_image: boolean;
  extracted_text: string | null;
  error: string | null;
}

// Khớp field name (snake_case) với TokenUsage bên AI service — response từ
// FastAPI không qua transform, giữ nguyên JSON gốc.
export interface TokenUsage {
  prompt_tokens: number;
  answer_tokens: number;
  thinking_tokens: number;
  total_tokens: number;
  embedding_characters: number;
}

// Khớp field name (snake_case) với schema Citation bên AI service
// (src/schemas/ask.py) — response từ FastAPI không qua transform.
export interface Citation {
  // Số thứ tự khối "TÀI LIỆU n" gốc — FE dùng để khớp marker "[[n]]" AI chèn
  // inline trong answer với đúng citation này (xem chat-interface.tsx).
  index: number;
  text: string;
  content: string;
  document_title: string | null;
  article: string | null;
  clause: string | null;
  point: string | null;
  source_file: string | null;
  document_id: number | null;
  score: number;
}

export interface AskResult {
  answer: string;
  citations: Citation[];
  status: string;
  token_usage: TokenUsage;
  // Ngôn ngữ phát hiện được từ câu hỏi (vd "Vietnamese", "English") — truyền
  // lại nguyên giá trị này khi gọi generateTitle/generateTitleStream để tiêu
  // đề cùng ngôn ngữ với câu trả lời, khỏi phải phát hiện lại lần nữa.
  language: string;
}

export interface GenerateTitleResult {
  title: string;
  token_usage: TokenUsage;
}

@Injectable()
export class AiService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async ingestDocument(
    payload: IngestDocumentPayload,
  ): Promise<IngestDocumentResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<IngestDocumentResult>(
        `${baseUrl}/ingestions/documents`,
        payload,
      ),
    );

    return response.data;
  }

  async deleteDocumentChunks(
    documentId: number,
  ): Promise<DeleteDocumentChunksResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.delete<DeleteDocumentChunksResult>(
        `${baseUrl}/ingestions/documents/${documentId}/chunks`,
      ),
    );

    return response.data;
  }

  async updateDocumentMetadata(
    documentId: number,
    title: string,
  ): Promise<UpdateDocumentMetadataResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.patch<UpdateDocumentMetadataResult>(
        `${baseUrl}/ingestions/documents/${documentId}/metadata`,
        { title },
      ),
    );

    return response.data;
  }

  async ask(
    question: string,
    history: AskChatTurn[],
    targetWords: number,
    maxOutputTokens: number,
    styleKey?: string | null,
    attachments?: AskAttachment[],
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<AskResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<AskResult>(`${baseUrl}/ask`, {
        question,
        history,
        target_words: targetWords,
        max_output_tokens: maxOutputTokens,
        style_key: styleKey,
        attachments,
        gemini_provider: geminiProvider,
        gemini_model: geminiModel,
      }),
    );

    return response.data;
  }

  // Gọi NGAY sau khi upload 1 file đính kèm lên Minio (lúc người dùng chọn
  // file, chưa chắc đã bấm Send) — tải + parse/OCR sẵn, để lúc gửi tin thật
  // AI service không phải làm lại (xem chat-attachment.service.ts).
  async resolveAttachment(
    objectKey: string,
    fileName: string,
    mimeType: string,
  ): Promise<ResolveAttachmentResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<ResolveAttachmentResult>(
        `${baseUrl}/attachments/resolve`,
        { objectKey, fileName, mimeType },
      ),
    );

    return response.data;
  }

  async generateTitle(
    question: string,
    answer: string,
    language = 'Vietnamese',
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<GenerateTitleResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<GenerateTitleResult>(`${baseUrl}/titles`, {
        question,
        answer,
        language,
        gemini_provider: geminiProvider,
        gemini_model: geminiModel,
      }),
    );

    return response.data;
  }

  async askStream(
    question: string,
    history: AskChatTurn[],
    targetWords: number,
    maxOutputTokens: number,
    styleKey?: string | null,
    attachments?: AskAttachment[],
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<Readable> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post(
        `${baseUrl}/ask/stream`,
        {
          question,
          history,
          target_words: targetWords,
          max_output_tokens: maxOutputTokens,
          style_key: styleKey,
          attachments,
          gemini_provider: geminiProvider,
          gemini_model: geminiModel,
        },
        { responseType: 'stream' },
      ),
    );

    return response.data;
  }

  async generateTitleStream(
    question: string,
    answer: string,
    language = 'Vietnamese',
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<Readable> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post(
        `${baseUrl}/titles/stream`,
        {
          question,
          answer,
          language,
          gemini_provider: geminiProvider,
          gemini_model: geminiModel,
        },
        { responseType: 'stream' },
      ),
    );

    return response.data;
  }
}
