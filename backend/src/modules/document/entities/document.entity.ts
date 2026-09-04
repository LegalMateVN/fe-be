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
