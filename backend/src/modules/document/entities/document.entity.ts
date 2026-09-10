import { DocumentChunk } from 'src/modules/document_chunk/entities/document-chunk.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DocumentIngestionStatus } from '../enums/documentIngestionStatus.enum';

@Entity('documents')
export class Document {
  @PrimaryGeneratedColumn()
  id: number;

  // Định danh dùng trên URL (/documents/:slug/view) thay vì `id` tăng dần —
  // cùng lý do với ChatSession.slug. Sinh tường minh ở service
  // (uploadDocument); default DB chỉ để backfill dữ liệu cũ.
  @Column({ type: 'uuid', unique: true, default: () => 'gen_random_uuid()' })
  slug: string;

  @Column()
  title: string;

  @Column()
  originalFileName: string;

  @Column()
  objectKey: string;

  @Column()
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @Column({
    type: 'enum',
    enum: DocumentIngestionStatus,
    default: DocumentIngestionStatus.PENDING,
  })
  ingestionStatus: DocumentIngestionStatus;

  @Column({ type: 'text', nullable: true })
  ingestionError?: string;

  // Ghi bởi AI service (kết nối Postgres trực tiếp, xem
  // ai/src/services/postgres_chunk_store.py) trong lúc chunking/embedding —
  // dùng để FE hiện % tiến trình thật thay vì animation giả.
  @Column({ type: 'int', nullable: true })
  totalChunks?: number;

  @Column({ type: 'int', default: 0 })
  processedChunks: number;

  // Cùng cơ chế với totalChunks/processedChunks nhưng cho pha parse/OCR
  // (trước khi chunk) — chủ yếu có ý nghĩa với PDF scan cần OCR nhiều
  // trang, vốn có thể mất vài phút mà trước đây FE không có gì để hiện.
  @Column({ type: 'int', nullable: true })
  totalPages?: number;

  @Column({ type: 'int', default: 0 })
  processedPages: number;

  @Column({ nullable: true })
  processedAt?: Date;

  // Vị trí MinIO của bản text đã chuẩn hóa (trước khi chunk/embed) — ghi
  // bởi AI service qua raw SQL (postgres_chunk_store.set_normalized_object_key),
  // cùng cơ chế với totalChunks/processedChunks ở trên. Null với tài liệu
  // chưa từng ingest thành công.
  @Column({ nullable: true })
  normalizedObjectKey?: string;

  // Vị trí MinIO của bản PDF dùng để HIỂN THỊ (khác objectKey — bản gốc
  // người dùng tải lên, và normalizedObjectKey — bản text dùng để chunk).
  // File PDF gốc dùng luôn objectKey làm giá trị này (không cần convert).
  // File DOCX/TXT được LibreOffice convert sang PDF 1 lần (xem
  // DocumentConversionService) để panel xem nguồn trong chat chỉ cần 1
  // trình xem PDF duy nhất cho mọi định dạng, thay vì dựng lại mỗi loại 1
  // kiểu (từng bị lệch định dạng/canh lề giữa PDF và DOCX). Null nếu tài
  // liệu upload trước tính năng này chưa từng được xem (tự convert bù lúc
  // đọc lần đầu — xem DocumentService.getDisplayContentStream).
  @Column({ nullable: true })
  displayObjectKey?: string;

  @Column({ default: false })
  isDeleted: boolean;

  // Đặt bởi PATCH /documents/:id/cancel-ingestion — AI service tự đọc cờ
  // này (kết nối Postgres trực tiếp, xem postgres_chunk_store.py) mỗi vòng
  // lặp embed 1 chunk để biết cần dừng sớm. NestJS reset lại false ngay khi
  // processIngestion() kết thúc (dù hủy, xong, hay lỗi).
  @Column({ default: false })
  cancelRequested: boolean;

  @CreateDateColumn()
  uploadedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => DocumentChunk, (chunk) => chunk.document)
  chunks: DocumentChunk[];
}
