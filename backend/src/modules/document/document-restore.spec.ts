import { DocumentIngestionStatus } from './enums/documentIngestionStatus.enum';
import { DocumentService } from './document.service';
import { Document } from './entities/document.entity';

// Restoring re-runs the whole ingestion, so the progress of the previous
// run must really be cleared in the database: save() skips undefined
// columns, which kept the old totalChunks and made the admin's progress
// card show "0/<old count> chunks" during OCR.
describe('DocumentService.restore', () => {
  const build = (document: Record<string, unknown>) => {
    const repository = {
      findOne: jest.fn().mockResolvedValue(document),
      save: jest.fn((doc: Document) => Promise.resolve(doc)),
    };
    const minio = { objectExists: jest.fn().mockResolvedValue(true) };
    const service = new DocumentService(
      repository as never,
      minio as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest
      .spyOn(
        service as unknown as { processIngestion: () => Promise<void> },
        'processIngestion',
      )
      .mockResolvedValue(undefined);
    return { service, repository };
  };

  it('clears the previous run with null so the database forgets it', async () => {
    const { service, repository } = build({
      id: 2,
      objectKey: 'documents/2.pdf',
      isDeleted: true,
      ingestionStatus: DocumentIngestionStatus.FAILED,
      ingestionError: 'OCR failed',
      totalChunks: 533,
      processedChunks: 533,
      totalPages: 150,
      processedPages: 150,
    });

    await service.restore(2);

    const saved: Document = repository.save.mock.calls[0][0];
    expect(saved).toMatchObject({
      isDeleted: false,
      ingestionStatus: DocumentIngestionStatus.PROCESSING,
      processedChunks: 0,
      processedPages: 0,
    });
    // toBeNull, not toBeUndefined: undefined is what left the old values.
    expect(saved.totalChunks).toBeNull();
    expect(saved.totalPages).toBeNull();
    expect(saved.ingestionError).toBeNull();
  });
});
