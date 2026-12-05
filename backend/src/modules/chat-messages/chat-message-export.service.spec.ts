import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import { MinioService } from '../minio/minio.service';
import { ChatMessageExportService } from './chat-message-export.service';
import { ChatMessage } from './schemas/chat-message.schema';

// The Word rendering is not what these tests are about; the Excel export
// reads the tables with marked's real lexer.
jest.mock('marked', () => {
  const actual = jest.requireActual<typeof import('marked')>('marked');
  return {
    marked: {
      parse: (markdown: string) => `<p>${markdown}</p>`,
      lexer: (markdown: string) => actual.marked.lexer(markdown),
    },
  };
});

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

// "Xuất Excel" under an answer with a table.
describe('ChatMessageExportService.buildExcelExport', () => {
  function build(content: string) {
    return new ChatMessageExportService(
      {
        getSessionForUser: jest
          .fn()
          .mockResolvedValue({ id: 7, title: 'Thu nhập tháng 12' }),
      } as unknown as ChatSessionService,
      {} as DocumentConversionService,
      {} as MinioService,
      {} as ConfigService,
      {
        findOne: jest.fn().mockResolvedValue({
          id: '6b04287009978debc0671795',
          role: 'assistant',
          content,
        }),
      } as unknown as Model<ChatMessage>,
    );
  }

  it('writes an .xlsx named after the conversation', async () => {
    const service = build(
      '| Khách | Thu nhập |\n|---|---|\n| A | 1.500.000 đ |',
    );

    const result = await service.buildExcelExport(
      3,
      7,
      '6b04287009978debc0671795',
    );

    // An .xlsx is a zip: "PK".
    expect(result.buffer.subarray(0, 2).toString()).toBe('PK');
    expect(result.fileName).toBe('Thu nhập tháng 12.xlsx');
  });

  it('refuses an answer without a table', async () => {
    await expect(
      build('Chỉ có chữ.').buildExcelExport(3, 7, '6b04287009978debc0671795'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
