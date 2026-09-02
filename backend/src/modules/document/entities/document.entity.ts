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

  @Column({ nullable: true })
  processedAt?: Date;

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
