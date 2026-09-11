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

    // Tạo sẵn bản PDF dùng để hiển thị (xem ghi chú ở
    // Document.displayObjectKey) ngay lúc upload — làm ngay ở đây (đợi xong
    // mới trả response) vì convert 1 file thường chỉ mất chưa tới vài giây,
    // khác hẳn ingestion (chunk + embed, có thể mất vài phút) nên không cần
    // đẩy xuống nền như processIngestion(). Lỗi convert KHÔNG được chặn
    // upload — đây là tính năng xem trước, không phải nghiệp vụ chính (hỏi
    // đáp dựa trên ingestion) của app.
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

    savedDocument.ingestionStatus = DocumentIngestionStatus.PROCESSING;
    savedDocument.ingestionError = undefined;
    await this.documentRepository.save(savedDocument);

    // Chunking + embedding phía AI service có thể mất vài phút với tài liệu
    // nhiều Điều — không await ở đây để khỏi giữ request HTTP của client mở
    // suốt thời gian đó. Tiến trình chạy nền, FE tự poll ingestionStatus qua
    // findOne() để biết khi nào xong (xem DocumentController.findOne).
    void this.processIngestion(savedDocument);

    return savedDocument;
  }

  private async processIngestion(document: Document): Promise<void> {
    try {
      const result = await this.aiService.ingestDocument({
        documentId: document.id,
        objectKey: document.objectKey,
        originalFileName: document.originalFileName,
        title: document.title,
      });

      if (result.cancelled) {
        // AI service tự phát hiện cờ cancelRequested giữa vòng lặp embed và
        // dừng sớm — không có gì để lưu (chunk mới chỉ ghi 1 lần ở cuối).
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

    // Luôn reset cờ hủy sau mỗi lần chạy, kể cả khi không bị hủy — tránh
    // cờ còn sót lại (vd race hiếm: bấm hủy đúng lúc chunk cuối vừa xong)
    // làm ảnh hưởng tới lần xử lý tiếp theo của tài liệu này.
    document.cancelRequested = false;

    // update() thay vì save(document) — document là object trong bộ nhớ lấy
    // từ lúc upload (chưa từng fetch lại từ DB) nên các cột do AI service ghi
    // trực tiếp qua raw SQL trong lúc ingest (totalChunks, processedChunks,
    // normalizedObjectKey — xem postgres_chunk_store.py) chưa từng được set
    // trên object này. save() sẽ coi các cột đó là NULL và ghi đè mất giá trị
    // AI service vừa ghi; update() chỉ đụng đúng các cột liệt kê dưới đây.
    await this.documentRepository.update(document.id, {
      ingestionStatus: document.ingestionStatus,
      processedAt: document.processedAt,
      ingestionError: document.ingestionError,
      cancelRequested: document.cancelRequested,
    });
  }

  async findAll(query: QueryDocumentDto): Promise<Paginated<Document>> {
    // Admin cần thấy cả tài liệu đã xóa mềm (kèm badge + nút khôi phục ở FE)
    // nên danh sách quản lý không lọc isDeleted — các thao tác sửa/xóa/xem
    // vẫn chặn tài liệu đã xóa ở findOne/updateTitle/softDelete/getViewUrl.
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

    return paginate(qb, query);
  }

  async findOne(id: number): Promise<Document | null> {
    return this.documentRepository.findOne({
      where: { id, isDeleted: false },
    });
  }

  // Tra cứu 1 lần khi FE mở thẳng URL /documents/:slug/view (bookmark, link
  // chia sẻ) để lấy về id thật, dùng cho mọi API còn lại như trước giờ.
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

  // Trả về 1 URL trỏ vào ĐÚNG domain Backend (không phải MinIO) mà trình
  // duyệt/Google Docs Viewer có thể mở thẳng (window.open, <iframe src>) mà
  // không cần header Authorization — bảo mật bằng token BE tự ký kèm hạn
  // dùng ngắn (query param "token"), xác thực lại ở
  // DocumentPublicController.getRawFile. Thay cho presigned URL của MinIO
  // trước đây vì MinIO tự host không có domain public — xem comment ở
  // MinioService.signFileAccessToken.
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

    return `${backendPublicUrl}/documents/${id}/raw-file?token=${token}`;
  }

  // Dùng bởi DocumentPublicController.getRawFile — xác thực token khớp đúng
  // :id trên URL (không chỉ khớp chữ ký, tránh trường hợp token của tài liệu
  // A bị dùng lại cho tài liệu B) rồi trả về document nếu còn hợp lệ.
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

  // Dùng để xem docx ngay trên trình duyệt (FE tự render bằng docx-preview
  // với bytes thật) — khác getViewUrl (URL public ký bởi Backend, dùng cho
  // PDF/TXT/Google Docs Viewer mà trình duyệt/Google tự mở thẳng, không gửi
  // kèm header được), endpoint này đi qua JWT của app nên không cần cấu hình
  // CORS cho MinIO.
  async getContentStream(objectKey: string): Promise<Readable> {
    return this.minioService.getObjectStream(objectKey);
  }

  // Convert 1 buffer DOCX/TXT sang PDF (qua LibreOffice) rồi upload thành 1
  // object PDF riêng, trả về objectKey của nó. Không gọi cho file PDF gốc —
  // trường hợp đó dùng thẳng objectKey sẵn có làm displayObjectKey, khỏi lưu
  // trùng 2 lần (xem 2 nơi gọi hàm này bên dưới).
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

  // Dùng cho panel xem nguồn trong chat (DocumentCitationViewer, FE) — MỌI
  // tài liệu (PDF/DOCX/TXT) đều trả về dạng PDF để FE chỉ cần đúng 1 trình
  // xem duy nhất. Tài liệu upload trước khi có tính năng này chưa có
  // displayObjectKey -> tự convert bù ngay lần đọc đầu tiên rồi lưu lại,
  // không cần chạy migration/backfill riêng.
  async getDisplayContentStream(document: Document): Promise<Readable> {
    if (document.displayObjectKey) {
      return this.minioService.getObjectStream(document.displayObjectKey);
    }

    if (document.mimeType.startsWith('application/pdf')) {
      // File PDF gốc đã tự nó là bản hiển thị — chỉ cần ghi nhận lại để lần
      // sau khỏi phải qua nhánh "chưa có displayObjectKey" này nữa.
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

  // Bản text đã chuẩn hóa (trước khi chunk/embed) — AI service ghi
  // normalizedObjectKey trực tiếp vào bảng documents khi ingest (xem
  // postgres_chunk_store.set_normalized_object_key). Tài liệu chưa từng
  // ingest thành công thì chưa có gì để xem.
  async getNormalizedContentStream(document: Document): Promise<Readable> {
    if (!document.normalizedObjectKey) {
      throw new NotFoundException(t('document.normalizedContentUnavailable'));
    }

    return this.minioService.getObjectStream(document.normalizedObjectKey);
  }

  async updateTitle(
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

    document.title = updateDocumentDto.title;

    const updatedDocument = await this.documentRepository.save(document);

    try {
      const metadataResult = await this.aiService.updateDocumentMetadata(
        updatedDocument.id,
        updatedDocument.title,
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

    // File gốc thường vẫn còn trong MinIO (xóa mềm không đụng tới nó) nhưng
    // vẫn kiểm tra lại trước khi đổi state — tránh việc chuyển isDeleted +
    // "Đang xử lý" xong AI service mới báo lỗi không tìm thấy file, vừa mất
    // thời gian vừa khó hiểu cho admin.
    const fileExists = await this.minioService.objectExists(document.objectKey);

    if (!fileExists) {
      throw new BadRequestException(t('document.restoreFileMissing'));
    }

    // softDelete() đã xóa hẳn chunks/embeddings phía AI service (không chỉ
    // ẩn), nên khôi phục không thể chỉ lật lại isDeleted — phải chunking +
    // embedding lại từ đầu. File gốc trong MinIO không bị đụng tới lúc xóa
    // nên dùng lại được, không cần upload lại.
    document.isDeleted = false;
    document.ingestionStatus = DocumentIngestionStatus.PROCESSING;
    document.ingestionError = undefined;
    document.totalChunks = undefined;
    document.processedChunks = 0;
    document.totalPages = undefined;
    document.processedPages = 0;

    const restoredDocument = await this.documentRepository.save(document);

    this.logger.log(`Document restored id=${restoredDocument.id}`);

    void this.processIngestion(restoredDocument);

    return restoredDocument;
  }

  // Xóa hẳn — chỉ áp dụng cho tài liệu đã xóa mềm trước đó (isDeleted=true).
  // Khác softDelete() (giữ lại file gốc trong MinIO để còn khôi phục được),
  // thao tác này xóa cả file gốc lẫn bản chuẩn hóa khỏi MinIO và xóa hẳn
  // dòng trong DB — không thể hoàn tác.
  async permanentlyDelete(id: number): Promise<Document | null> {
    const document = await this.documentRepository.findOne({
      where: { id, isDeleted: true },
    });

    if (!document) {
      return null;
    }

    // Best-effort: softDelete() đã dọn chunks/embeddings từ trước, gọi lại
    // ở đây chỉ để phòng trường hợp lần dọn đó từng lỗi giữa chừng — không
    // để lỗi dọn dẹp chặn việc xóa vĩnh viễn mà admin đã xác nhận.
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

      // File PDF gốc dùng chung objectKey làm displayObjectKey (xem
      // createDisplayPdf) -> tránh xóa trùng 1 object 2 lần.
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

    await this.documentRepository.delete(document.id);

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

    // Chỉ đặt cờ — processIngestion() đang chờ response của AI service sẽ
    // tự cập nhật ingestionStatus khi AI service phát hiện cờ này và dừng
    // sớm (xem ingestion_service.py). Không có gì để hủy "ngay lập tức" ở
    // phía NestJS vì công việc thật sự đang chạy bên AI service.
    document.cancelRequested = true;
    return this.documentRepository.save(document);
  }
}
