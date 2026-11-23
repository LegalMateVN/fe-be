import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import { MinioService } from '../minio/minio.service';
import { ChatMessageExportService } from './chat-message-export.service';
import { ChatMessage } from './schemas/chat-message.schema';

// `marked` ships ESM only, which the unit Jest config doesn't transform
// (the e2e config maps it to its UMD build, see README → Tests). The
// markdown rendering is not what these tests are about.
jest.mock('marked', () => ({
  marked: { parse: (markdown: string) => `<p>${markdown}</p>` },
}));

// The mobile app's "View" shows the answer's Word export as a PDF in its
// own viewer (an Android phone often has no app that opens .docx).
describe('ChatMessageExportService.buildExportPdf', () => {
  const docx = Buffer.from('docx bytes');
  const pdf = Buffer.from('%PDF-1.7');

  function build(role: 'assistant' | 'user' = 'assistant') {
    const conversion = {
      convertHtmlToDocx: jest.fn().mockResolvedValue(docx),
      convertToPdf: jest.fn().mockResolvedValue(pdf),
    };
    const service = new ChatMessageExportService(
      {
        getSessionForUser: jest
          .fn()
          .mockResolvedValue({ id: 7, title: 'Chia đất khi ly hôn' }),
      } as unknown as ChatSessionService,
      conversion as unknown as DocumentConversionService,
      {} as MinioService,
      {} as ConfigService,
      {
        findOne: jest.fn().mockResolvedValue({
          id: '6b04287009978debc0671795',
          role,
          content: 'Tài sản chung được chia đôi [[1]].',
        }),
      } as unknown as Model<ChatMessage>,
    );
    return { service, conversion };
  }

  it('converts the same .docx the Word export makes, named alike', async () => {
    const { service, conversion } = build();

    const result = await service.buildExportPdf(
      3,
      7,
      '6b04287009978debc0671795',
    );

    expect(conversion.convertToPdf).toHaveBeenCalledWith(docx, '.docx');
    expect(result.buffer).toBe(pdf);
    expect(result.fileName).toMatch(/^Chia đất khi ly hôn.*\.pdf$/);
  });

  it('refuses a question, like the Word export', async () => {
    const { service, conversion } = build('user');

    await expect(
      service.buildExportPdf(3, 7, '6b04287009978debc0671795'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(conversion.convertToPdf).not.toHaveBeenCalled();
  });
});
