import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { MinioService } from '../minio/minio.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentRelationService } from './document-relation.service';
import { pickValidity, validityPayload } from './document-validity';
import { DocumentService } from './document.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { GeminiProviderService } from '../gemini-provider/gemini-provider.service';
import { CreateDocumentDto } from './dtos/create-document.dto';
import { UpdateDocumentDto } from './dtos/update-document.dto';
import { Document } from './entities/document.entity';
import { DocumentValidityStatus } from './enums/documentValidityStatus.enum';

async function errorsOf<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
): Promise<string[]> {
  const dto = plainToInstance(cls, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('document validity DTOs', () => {
  it('accepts an upload with only a title (old clients)', async () => {
    expect(await errorsOf(CreateDocumentDto, { title: 'BLHS 2015' })).toEqual(
      [],
    );
  });

  it('treats empty multipart fields as no value', async () => {
    const dto = plainToInstance(CreateDocumentDto, {
      title: 'Luật Đất đai 2013',
      documentNumber: '  ',
      issuedDate: '',
      validityStatus: '',
      replacedBy: ' Luật Đất đai 2024 ',
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.documentNumber).toBeNull();
    expect(dto.issuedDate).toBeNull();
    expect(dto.validityStatus).toBeNull();
    expect(dto.replacedBy).toBe('Luật Đất đai 2024');
  });

  it('rejects a bad date and an unknown status', async () => {
    expect(
      await errorsOf(UpdateDocumentDto, {
        expiredDate: '01/08/2024',
        validityStatus: 'repealed',
      }),
    ).toEqual(['expiredDate', 'validityStatus']);
  });

  it('allows an edit without a title', async () => {
    expect(
      await errorsOf(UpdateDocumentDto, {
        validityStatus: 'expired',
        expiredDate: '2024-08-01',
      }),
    ).toEqual([]);
    expect(await errorsOf(UpdateDocumentDto, { title: '' })).toEqual(['title']);
  });
});

describe('pickValidity / validityPayload', () => {
  it('keeps only the fields sent, nulls included', () => {
    expect(
      pickValidity({ expiredDate: null, validityStatus: undefined }),
    ).toEqual({ expiredDate: null });
  });

  it('sends the full set with dates as YYYY-MM-DD', () => {
    const document = {
      documentNumber: '45/2013/QH13',
      issuedDate: '2013-11-29',
      effectiveDate: new Date('2014-07-01T00:00:00Z'),
      expiredDate: null,
      validityStatus: DocumentValidityStatus.PARTIALLY_EXPIRED,
      replacedBy: null,
    } as unknown as Document;
    expect(validityPayload(document)).toEqual({
      documentNumber: '45/2013/QH13',
      issuedDate: '2013-11-29',
      effectiveDate: '2014-07-01',
      expiredDate: null,
      validityStatus: 'partially_expired',
      replacedBy: null,
    });
  });
});

// No links: the relation side is covered in document-relations.spec.ts.
function relationServiceStub() {
  return {
    validate: jest.fn().mockResolvedValue(undefined),
    setRelations: jest.fn().mockResolvedValue([]),
    outgoingTargetIds: jest.fn().mockResolvedValue([]),
    neighbourIds: jest.fn().mockResolvedValue([]),
    recomputeTargets: jest.fn().mockResolvedValue(undefined),
    pushMetadata: jest.fn().mockResolvedValue(undefined),
    attachLinks: jest.fn((documents: Document[]) => Promise.resolve(documents)),
    relationPayload: jest.fn().mockResolvedValue({
      replaces: [],
      amends: [],
      amendedBy: [],
      amendsIds: [],
      amendedByIds: [],
    }),
  };
}

describe('DocumentService.updateDocument', () => {
  function setup(existing: Partial<Document>) {
    const repository = {
      findOne: jest.fn().mockResolvedValue({ ...existing }),
      save: jest.fn((document: Document) => Promise.resolve(document)),
    };
    const aiService = {
      updateDocumentMetadata: jest.fn().mockResolvedValue({
        document_id: existing.id,
        title: existing.title,
        postgres_updated: 1,
        elasticsearch_updated: 1,
      }),
    };
    const service = new DocumentService(
      repository as unknown as Repository<Document>,
      {} as MinioService,
      aiService as unknown as AiService,
      {} as DocumentConversionService,
      {} as ConfigService,
      relationServiceStub() as unknown as DocumentRelationService,
      {
        getCurrentConfig: jest.fn().mockResolvedValue({
          provider: GeminiProvider.VERTEX_AI,
          model: 'gemini-3.8-flash',
        }),
      } as unknown as GeminiProviderService,
    );
    return { service, repository, aiService };
  }

  const existing: Partial<Document> = {
    id: 7,
    title: 'Luật Đất đai 2013',
    documentNumber: '45/2013/QH13',
    issuedDate: '2013-11-29',
    effectiveDate: '2014-07-01',
    expiredDate: null,
    validityStatus: DocumentValidityStatus.IN_FORCE,
    replacedBy: null,
  };

  it('changes only the fields sent and pushes the full set to the AI', async () => {
    const { service, aiService } = setup(existing);

    const updated = await service.updateDocument(7, {
      validityStatus: DocumentValidityStatus.EXPIRED,
      expiredDate: '2024-08-01',
      replacedBy: 'Luật Đất đai 2024',
    });

    expect(updated?.title).toBe('Luật Đất đai 2013');
    expect(updated?.documentNumber).toBe('45/2013/QH13');
    expect(aiService.updateDocumentMetadata).toHaveBeenCalledWith(7, {
      title: 'Luật Đất đai 2013',
      documentNumber: '45/2013/QH13',
      issuedDate: '2013-11-29',
      effectiveDate: '2014-07-01',
      expiredDate: '2024-08-01',
      validityStatus: 'expired',
      replacedBy: 'Luật Đất đai 2024',
      replaces: [],
      amends: [],
      amendedBy: [],
      amendsIds: [],
      amendedByIds: [],
    });
  });

  it('a null status goes back to in force', async () => {
    const { service } = setup({
      ...existing,
      validityStatus: DocumentValidityStatus.EXPIRED,
    });
    const updated = await service.updateDocument(7, { validityStatus: null });
    expect(updated?.validityStatus).toBe(DocumentValidityStatus.IN_FORCE);
  });

  it('keeps the edit when the AI service fails', async () => {
    const { service, aiService, repository } = setup(existing);
    aiService.updateDocumentMetadata.mockRejectedValue(new Error('down'));
    jest
      .spyOn(
        (service as unknown as { logger: { error: () => void } }).logger,
        'error',
      )
      .mockImplementation(() => undefined);

    const updated = await service.updateDocument(7, { title: 'Mới' });

    expect(updated?.title).toBe('Mới');
    expect(repository.save).toHaveBeenCalled();
  });

  it("sends the validity and the admin's Gemini provider on ingest", async () => {
    const { service, aiService } = setup(existing);
    const ingestDocument = jest.fn().mockResolvedValue({ cancelled: false });
    (aiService as unknown as { ingestDocument: jest.Mock }).ingestDocument =
      ingestDocument;
    (
      service as unknown as { documentRepository: { update: jest.Mock } }
    ).documentRepository.update = jest.fn();

    await (
      service as unknown as {
        processIngestion: (document: Document) => Promise<void>;
      }
    ).processIngestion({
      ...existing,
      objectKey: 'documents/x.pdf',
      originalFileName: 'x.pdf',
    } as Document);

    expect(ingestDocument).toHaveBeenCalledWith({
      documentId: 7,
      objectKey: 'documents/x.pdf',
      originalFileName: 'x.pdf',
      title: 'Luật Đất đai 2013',
      documentNumber: '45/2013/QH13',
      issuedDate: '2013-11-29',
      effectiveDate: '2014-07-01',
      expiredDate: null,
      validityStatus: 'in_force',
      replacedBy: null,
      replaces: [],
      amends: [],
      amendedBy: [],
      amendsIds: [],
      amendedByIds: [],
      geminiProvider: 'vertex_ai',
    });
  });
});
