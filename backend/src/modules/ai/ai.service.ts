import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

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
}
