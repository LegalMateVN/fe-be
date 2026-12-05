import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Readable } from 'stream';
import { Repository } from 'typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { AiService } from '../ai/ai.service';
import { MinioService } from '../minio/minio.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentRelationService } from './document-relation.service';
import { GeminiProviderService } from '../gemini-provider/gemini-provider.service';
import { pickValidity, validityPayload } from './document-validity';
import { CreateDocumentDto } from './dtos/create-document.dto';
import {
  DocumentDeletedFilter,
  DocumentFileType,
  QueryDocumentDto,
  SortOrder,
} from './dtos/query-document.dto';
import { UpdateDocumentDto } from './dtos/update-document.dto';
import { Document } from './entities/document.entity';
import { DocumentIngestionStatus } from './enums/documentIngestionStatus.enum';
import { DocumentValidityStatus } from './enums/documentValidityStatus.enum';

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// mimeType stored for TXT includes a charset suffix ("text/plain; charset=utf-8"),
// so file-type filtering matches by prefix rather than equality.
const FILE_TYPE_MIME_PREFIX: Record<DocumentFileType, string> = {
  [DocumentFileType.PDF]: 'application/pdf',
  [DocumentFileType.DOCX]:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  [DocumentFileType.TXT]: 'text/plain',
};

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,

    private readonly minioService: MinioService,
    private readonly aiService: AiService,
    private readonly documentConversionService: DocumentConversionService,
    private readonly configService: ConfigService,
    private readonly relationService: DocumentRelationService,
    private readonly geminiProviderService: GeminiProviderService,
  ) {}

  async uploadDocument(
    createDocumentDto: CreateDocumentDto,
    file: Express.Multer.File,
  ): Promise<Document> {
    if (!file) {
      throw new BadRequestException(t('validation.fileRequired'));
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(t('document.fileTypeNotAllowed'));
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(t('document.fileTooLarge'));
    }

    // Bad links are rejected before the file is stored anywhere.
    const relations = createDocumentDto.relations ?? [];
    await this.relationService.validate(null, relations);

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `documents/${randomUUID()}${extension}`;

    const storedMimeType =
      file.mimetype === 'text/plain'
        ? 'text/plain; charset=utf-8'
        : file.mimetype;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: storedMimeType,
    });

    // Generates the display PDF (see the note on Document.displayObjectKey)
    // right at upload time — done here synchronously (waiting for it
    // before returning the response) since converting one file usually
    // takes under a few seconds, very different from ingestion (chunk +
    // embed, which can take minutes), so it doesn't need to be pushed to
    // the background like processIngestion(). A conversion error must NOT
    // block the upload — this is a preview feature, not the app's core
    // business (Q&A based on ingestion).
    let displayObjectKey: string | undefined;
    try {
      displayObjectKey = storedMimeType.startsWith('application/pdf')
        ? objectKey
        : await this.createDisplayPdf(file.buffer, extension);
    } catch (error) {
      this.logger.error(
        `Display PDF generation failed on upload title=${createDocumentDto.title}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    const document = this.documentRepository.create({
      ...pickValidity(createDocumentDto),
      validityStatus:
        createDocumentDto.validityStatus ?? DocumentValidityStatus.IN_FORCE,
      title: createDocumentDto.title,
      slug: randomUUID(),
      originalFileName: file.originalname,
      objectKey,
      mimeType: storedMimeType,
      size: file.size,
      ingestionStatus: DocumentIngestionStatus.PENDING,
      isDeleted: false,
      displayObjectKey,
    });

    const savedDocument = await this.documentRepository.save(document);

    this.logger.log(`Document uploaded title=${savedDocument.title}`);

    // "Liên kết văn bản cũ": the older documents' validity follows right
    // away. This document's own chunks get the links at ingest time.
    if (relations.length > 0) {
      const targetIds = await this.relationService.setRelations(
        savedDocument.id,
        relations,
      );
      await this.relationService.recomputeTargets(targetIds);
      await this.relationService.pushMetadata(targetIds);
    }

    savedDocument.ingestionStatus = DocumentIngestionStatus.PROCESSING;
    savedDocument.ingestionError = undefined;
    await this.documentRepository.save(savedDocument);

    // Chunking + embedding on the AI service side can take minutes for a
    // document with many Điều — not awaited here so the client's HTTP
    // request doesn't stay open the whole time. It runs in the
    // background, the FE polls ingestionStatus via findOne() to know when
    // it's done (see DocumentController.findOne).
    void this.processIngestion(savedDocument);

    return savedDocument;
  }

  private async processIngestion(document: Document): Promise<void> {
    try {
      // Embeds with the provider the admin picked at /admin/ai-management,
      // as the chat does — not the AI service's DEFAULT_GEMINI_PROVIDER,
      // which may point at a provider that has run out of credit.
      const { provider: geminiProvider } =
        await this.geminiProviderService.getCurrentConfig();
      const result = await this.aiService.ingestDocument({
        documentId: document.id,
        objectKey: document.objectKey,
        originalFileName: document.originalFileName,
        title: document.title,
        ...validityPayload(document),
        ...(await this.relationService.relationPayload(document.id)),
        geminiProvider,
      });

      if (result.cancelled) {
        // The AI service detected the cancelRequested flag itself mid-way
        // through the embed loop and stopped early — nothing to save
        // (new chunks are only written once, at the very end).
        this.logger.log(`Document ingestion cancelled id=${document.id}`);
        document.ingestionStatus = DocumentIngestionStatus.CANCELLED;
        document.ingestionError = undefined;
      } else {
        document.ingestionStatus = DocumentIngestionStatus.COMPLETED;
        document.processedAt = new Date();
        document.ingestionError = undefined;
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Ingestion failed';

      this.logger.error(
        `Document ingestion failed id=${document.id}`,
        error instanceof Error ? error.stack : String(error),
      );

      document.ingestionStatus = DocumentIngestionStatus.FAILED;
      document.ingestionError = message;
    }

    // Always reset the cancel flag after every run, even when not
    // actually cancelled — avoids a leftover flag (e.g. a rare race: hit
    // cancel right as the last chunk just finished) affecting this
    // document's next processing run.
    document.cancelRequested = false;

    // update() instead of save(document) — document is an in-memory
    // object from upload time (never re-fetched from the DB), so the
    // columns the AI service writes directly via raw SQL during ingest
    // (totalChunks, processedChunks, normalizedObjectKey — see
    // postgres_chunk_store.py) were never set on this object. save()
    // would treat those columns as NULL and overwrite the value the AI
    // service just wrote; update() only touches the exact columns listed
    // below.
    await this.documentRepository.update(document.id, {
      ingestionStatus: document.ingestionStatus,
      processedAt: document.processedAt,
      ingestionError: document.ingestionError,
      cancelRequested: document.cancelRequested,
    });

    // A link made (or changed) while this document was still being
    // ingested reached the AI service before its chunks existed, so the
    // chunks were written with the links as of ingest start: send the
    // current ones again.
    if (
      document.ingestionStatus === DocumentIngestionStatus.COMPLETED &&
      (await this.relationService.neighbourIds(document.id)).length > 0
    ) {
      await this.relationService.pushMetadata([document.id]);
    }
  }

  async findAll(query: QueryDocumentDto): Promise<Paginated<Document>> {
    // The admin needs to see soft-deleted documents too (with a badge +
    // restore button on the FE), so this management list doesn't filter
    // by isDeleted — edit/delete/view operations still block a deleted
    // document in findOne/updateDocument/softDelete/getViewUrl.
    const qb = this.documentRepository.createQueryBuilder('document');

    if (query.search?.trim()) {
      qb.andWhere(
        '(unaccent(LOWER(document.title)) LIKE unaccent(LOWER(:search)) OR unaccent(LOWER(document.originalFileName)) LIKE unaccent(LOWER(:search)))',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.status) {
      qb.andWhere('document.ingestionStatus = :status', {
        status: query.status,
      });
    }

    if (query.fileType) {
      qb.andWhere('document.mimeType LIKE :mimePrefix', {
        mimePrefix: `${FILE_TYPE_MIME_PREFIX[query.fileType]}%`,
      });
    }

    if (query.deletedFilter === DocumentDeletedFilter.ACTIVE) {
      qb.andWhere('document.isDeleted = :isDeleted', { isDeleted: false });
    } else if (query.deletedFilter === DocumentDeletedFilter.DELETED) {
      qb.andWhere('document.isDeleted = :isDeleted', { isDeleted: true });
    }

    qb.orderBy(
      `document.${query.sortBy ?? 'uploadedAt'}`,
      query.sortOrder ?? SortOrder.DESC,
    );

    const page = await paginate(qb, query);
    await this.relationService.attachLinks(page.items);
    return page;
  }

  async findOne(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: { id, isDeleted: false },
    });
    if (document) await this.relationService.attachLinks([document]);
    return document;
  }

  // Looked up once when the FE opens the /documents/:slug/view URL
  // directly (bookmark, shared link) to get the real id, used for every
  // other API as before.
  async findOneBySlug(slug: string): Promise<Document | null> {
    return this.documentRepository.findOne({
      where: { slug, isDeleted: false },
    });
  }

  private resolveResponseContentType(mimeType: string): string {
    return mimeType === 'text/plain' || mimeType === 'text/plain; charset=utf-8'
      ? 'text/plain; charset=utf-8'
      : mimeType;
  }

  // Returns a URL pointing at the Backend's OWN domain (not MinIO) that a
  // browser/Google Docs Viewer can open directly (window.open, <iframe
  // src>) without an Authorization header — secured by a token the BE
  // signs itself with a short expiry (the "token" query param),
  // re-verified in DocumentPublicController.getRawFile. Replaces the old
  // MinIO presigned URL since self-hosted MinIO has no public domain —
  // see the comment on MinioService.signFileAccessToken.
  async getViewUrl(
    id: number,
    expiresInSeconds = 60 * 5,
  ): Promise<string | null> {
    const document = await this.documentRepository.findOne({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!document) {
      return null;
    }

    const token = this.minioService.signFileAccessToken(
      { documentId: id },
      expiresInSeconds,
    );
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');

    // The trailing /${originalFileName} segment is PURELY cosmetic — the
    // token is still the only thing verified server-side (see
    // getDocumentForRawFileToken) — but it gives the URL a real file
    // extension (.docx/.pdf/.txt), which Google Docs Viewer's format
    // sniffing leans on more heavily than the Content-Type header alone
    // (this route serves DOCX through Google Docs Viewer — see
    // app/admin/documents/[id]/view/page.tsx — and PDF/TXT opened
    // directly by the browser, unaffected by this cosmetic change).
    return `${backendPublicUrl}/documents/${id}/raw-file/${encodeURIComponent(document.originalFileName)}?token=${token}`;
  }

  // Used by DocumentPublicController.getRawFile — verifies the token
  // matches the exact :id on the URL (not just a valid signature, to
  // avoid document A's token being reused for document B), then returns
  // the document if still valid.
  async getDocumentForRawFileToken(
    id: number,
    token: string,
  ): Promise<{ document: Document; responseContentType: string }> {
    let payload: { documentId: number };
    try {
      payload = this.minioService.verifyFileAccessToken(token);
    } catch {
      throw new ForbiddenException('Invalid or expired token');
    }

    if (payload.documentId !== id) {
      throw new ForbiddenException('Token does not match this document');
    }

    const document = await this.documentRepository.findOne({
      where: { id, isDeleted: false },
    });

    if (!document) {
      throw new NotFoundException(t('document.notFound'));
    }

    return {
      document,
      responseContentType: this.resolveResponseContentType(document.mimeType),
    };
  }

  // Used to view a docx right in the browser (the FE renders it itself
  // with docx-preview using the real bytes) — unlike getViewUrl (a public
  // URL signed by the Backend, used for PDF/TXT/the Google Docs Viewer,
  // which the browser/Google opens directly without sending a header),
  // this endpoint goes through the app's own JWT, so no CORS
  // configuration is needed for MinIO.
  async getContentStream(objectKey: string): Promise<Readable> {
    return this.minioService.getObjectStream(objectKey);
  }

  // Converts a DOCX/TXT buffer to PDF (via LibreOffice) then uploads it
  // as its own separate PDF object, returning its objectKey. Never called
  // for an original PDF file — that case just reuses the existing
  // objectKey as displayObjectKey, avoiding storing the same content
  // twice (see the 2 call sites below).
  private async createDisplayPdf(
    buffer: Buffer,
    originalExtension: string,
  ): Promise<string> {
    const pdfBuffer = await this.documentConversionService.convertToPdf(
      buffer,
      originalExtension,
    );
    const displayObjectKey = `documents/${randomUUID()}-display.pdf`;

    await this.minioService.uploadBuffer({
      objectKey: displayObjectKey,
      buffer: pdfBuffer,
      mimeType: 'application/pdf',
    });

    return displayObjectKey;
  }

  // Used by the source-viewing panel in chat (DocumentCitationViewer, FE)
  // — EVERY document (PDF/DOCX/TXT) is returned as PDF so the FE only
  // needs a single viewer. A document uploaded before this feature
  // existed has no displayObjectKey yet -> converted lazily on the first
  // read and saved back, no separate migration/backfill needed.
  async getDisplayContentStream(document: Document): Promise<Readable> {
    if (document.displayObjectKey) {
      return this.minioService.getObjectStream(document.displayObjectKey);
    }

    if (document.mimeType.startsWith('application/pdf')) {
      // An original PDF file is already its own display version — just
      // record it so next time it skips this "no displayObjectKey yet"
      // branch entirely.
      await this.documentRepository.update(document.id, {
        displayObjectKey: document.objectKey,
      });
      return this.minioService.getObjectStream(document.objectKey);
    }

    const originalBuffer = await this.minioService.getObjectBuffer(
      document.objectKey,
    );
    const displayObjectKey = await this.createDisplayPdf(
      originalBuffer,
      extname(document.objectKey),
    );

    await this.documentRepository.update(document.id, { displayObjectKey });

    return this.minioService.getObjectStream(displayObjectKey);
  }

  // The normalized text (before chunking/embedding) — the AI service
  // writes normalizedObjectKey directly into the documents table during
  // ingest (see postgres_chunk_store.set_normalized_object_key). A
  // document never successfully ingested has nothing to view yet.
  async getNormalizedContentStream(document: Document): Promise<Readable> {
    if (!document.normalizedObjectKey) {
      throw new NotFoundException(t('document.normalizedContentUnavailable'));
    }

    return this.minioService.getObjectStream(document.normalizedObjectKey);
  }

  // Edits the title and/or validity (only the fields sent), then copies
  // the change into the AI service's chunk metadata so retrieval and the
  // answer use it right away, without re-ingesting. Best effort like
  // before: an AI-side failure is logged, the edit is kept, and the next
  // edit or a re-ingest (restore) brings the chunks up to date.
  async updateDocument(
    id: number,
    updateDocumentDto: UpdateDocumentDto,
  ): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!document) {
      return null;
    }

    if (updateDocumentDto.title !== undefined) {
      document.title = updateDocumentDto.title;
    }
    const validity = pickValidity(updateDocumentDto);
    Object.assign(document, validity);
    // null means "back to the default" for the one non-nullable column.
    if (validity.validityStatus === null) {
      document.validityStatus = DocumentValidityStatus.IN_FORCE;
    }

    const updatedDocument = await this.documentRepository.save(document);

    // "Liên kết văn bản cũ": the older documents this one links to (the
    // ones just unlinked included) follow the new links, and every linked
    // document gets fresh chunk metadata (a new title or số hiệu changes
    // the label the others show).
    const changedTargets =
      updateDocumentDto.relations !== undefined
        ? await this.relationService.setRelations(
            id,
            updateDocumentDto.relations,
          )
        : [];
    const targets = [
      ...changedTargets,
      ...(await this.relationService.outgoingTargetIds(id)),
    ];
    await this.relationService.recomputeTargets(targets);

    try {
      const metadataResult = await this.aiService.updateDocumentMetadata(
        updatedDocument.id,
        {
          title: updatedDocument.title,
          ...validityPayload(updatedDocument),
          ...(await this.relationService.relationPayload(id)),
        },
      );

      this.logger.log(
        `Updated chunk metadata for document id=${updatedDocument.id} postgres=${metadataResult.postgres_updated} elasticsearch=${metadataResult.elasticsearch_updated}`,
      );
    } catch (error) {
      this.logger.error(
        `Document chunk metadata update failed id=${updatedDocument.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    await this.relationService.pushMetadata([
      ...changedTargets,
      ...(await this.relationService.neighbourIds(id)),
    ]);

    await this.relationService.attachLinks([updatedDocument]);
    return updatedDocument;
  }

  async softDelete(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!document) {
      return null;
    }

    document.isDeleted = true;

    const deletedDocument = await this.documentRepository.save(document);

    try {
      const cleanupResult = await this.aiService.deleteDocumentChunks(
        deletedDocument.id,
      );

      this.logger.log(
        `Deleted chunks for document id=${deletedDocument.id} postgres=${cleanupResult.postgres_deleted} elasticsearch=${cleanupResult.elasticsearch_deleted}`,
      );
    } catch (error) {
      this.logger.error(
        `Document chunk cleanup failed id=${deletedDocument.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    return deletedDocument;
  }

  async restore(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: {
        id,
        isDeleted: true,
      },
    });

    if (!document) {
      return null;
    }

    // The original file usually still exists in MinIO (a soft delete
    // doesn't touch it), but this still double-checks before changing
    // state — avoids flipping isDeleted + "Processing" only for the AI
    // service to then report the file missing, wasting time and
    // confusing the admin.
    const fileExists = await this.minioService.objectExists(document.objectKey);

    if (!fileExists) {
      throw new BadRequestException(t('document.restoreFileMissing'));
    }

    // softDelete() already permanently deleted the chunks/embeddings on
    // the AI service side (not just hidden them), so restoring can't just
    // flip isDeleted back — it has to chunk + embed all over again. The
    // original file in MinIO wasn't touched at delete time, so it can be
    // reused, no need to re-upload.
    // null, not undefined: save() skips undefined columns, which left the
    // old totalChunks in place, so the admin's progress card showed
    // "0/<old count> chunks" through the whole OCR phase instead of the
    // pages read (it only shows pages while totalChunks is null).
    document.isDeleted = false;
    document.ingestionStatus = DocumentIngestionStatus.PROCESSING;
    document.ingestionError = null;
    document.totalChunks = null;
    document.processedChunks = 0;
    document.totalPages = null;
    document.processedPages = 0;

    const restoredDocument = await this.documentRepository.save(document);

    this.logger.log(`Document restored id=${restoredDocument.id}`);

    void this.processIngestion(restoredDocument);

    return restoredDocument;
  }

  // Permanent delete — only applies to a document already soft-deleted
  // (isDeleted=true). Unlike softDelete() (which keeps the original file
  // in MinIO so it can still be restored), this operation deletes both
  // the original file and the normalized version from MinIO and deletes
  // the DB row for good — it cannot be undone.
  async permanentlyDelete(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: { id, isDeleted: true },
    });

    if (!document) {
      return null;
    }

    // Best-effort: softDelete() already cleaned up the chunks/embeddings
    // earlier, calling it again here just covers the case where that
    // cleanup failed partway through — a cleanup error must not block a
    // permanent delete the admin already confirmed.
    try {
      await this.aiService.deleteDocumentChunks(document.id);
    } catch (error) {
      this.logger.error(
        `Chunk cleanup before permanent delete failed id=${document.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    try {
      await this.minioService.removeObject(document.objectKey);

      if (document.normalizedObjectKey) {
        await this.minioService.removeObject(document.normalizedObjectKey);
      }

      // An original PDF file shares objectKey as its displayObjectKey
      // (see createDisplayPdf) -> avoid deleting the same object twice.
      if (
        document.displayObjectKey &&
        document.displayObjectKey !== document.objectKey
      ) {
        await this.minioService.removeObject(document.displayObjectKey);
      }
    } catch (error) {
      this.logger.error(
        `MinIO cleanup before permanent delete failed id=${document.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    // The links go with the row (ON DELETE CASCADE): the older documents
    // it replaced / amended get their validity back (see
    // document-relations.ts) and every linked document drops its label.
    const linked = await this.relationService.linkedBeforeDelete(document.id);

    await this.documentRepository.delete(document.id);

    await this.relationService.recomputeTargets(linked.targetIds);
    await this.relationService.pushMetadata(linked.neighbourIds);

    this.logger.log(`Document permanently deleted id=${document.id}`);

    return document;
  }

  async requestCancelIngestion(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: {
        id,
        ingestionStatus: DocumentIngestionStatus.PROCESSING,
      },
    });

    if (!document) {
      return null;
    }

    // Just sets the flag — processIngestion(), still waiting on the AI
    // service's response, will update ingestionStatus itself once the AI
    // service detects this flag and stops early (see
    // ingestion_service.py). There's nothing to cancel "immediately" on
    // the NestJS side since the real work is running on the AI service.
    document.cancelRequested = true;
    return this.documentRepository.save(document);
  }
}
