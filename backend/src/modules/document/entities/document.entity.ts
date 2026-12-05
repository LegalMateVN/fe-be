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
import { DocumentValidityStatus } from '../enums/documentValidityStatus.enum';
import type { DocumentLinks, LinkedValidity } from '../document-relations';

@Entity('documents')
export class Document {
  @PrimaryGeneratedColumn()
  id: number;

  // Identifier used in the URL (/documents/:slug/view) instead of the
  // auto-incrementing `id` — same reason as ChatSession.slug. Generated
  // explicitly in the service (uploadDocument); the DB default is only
  // for backfilling old data.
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
  ingestionError?: string | null;

  // Written by the AI service (connects directly to Postgres, see
  // ai/src/services/postgres_chunk_store.py) during chunking/embedding —
  // used by the FE to show a real progress percentage instead of a fake
  // animation.
  @Column({ type: 'int', nullable: true })
  totalChunks?: number | null;

  @Column({ type: 'int', default: 0 })
  processedChunks: number;

  // Same mechanism as totalChunks/processedChunks but for the parse/OCR
  // phase (before chunking) — mainly meaningful for scanned PDFs needing
  // OCR across many pages, which can take a few minutes and previously
  // had nothing for the FE to show.
  @Column({ type: 'int', nullable: true })
  totalPages?: number | null;

  @Column({ type: 'int', default: 0 })
  processedPages: number;

  @Column({ nullable: true })
  processedAt?: Date;

  // MinIO location of the normalized text (before chunking/embedding) —
  // written by the AI service via raw SQL
  // (postgres_chunk_store.set_normalized_object_key), same mechanism as
  // totalChunks/processedChunks above. Null for a document never
  // successfully ingested.
  @Column({ nullable: true })
  normalizedObjectKey?: string;

  // MinIO location of the PDF used for DISPLAY (different from objectKey
  // — the original file the user uploaded, and normalizedObjectKey — the
  // text version used for chunking). An original PDF file just reuses
  // objectKey as this value (no conversion needed). A DOCX/TXT file is
  // converted to PDF once by LibreOffice (see DocumentConversionService)
  // so the source-viewing panel in chat only needs a single PDF viewer for
  // every format, instead of building a different one per type (which
  // once caused formatting/margin mismatches between PDF and DOCX). Null
  // if a document uploaded before this feature existed has never been
  // viewed (converted lazily on first read — see
  // DocumentService.getDisplayContentStream).
  @Column({ nullable: true })
  displayObjectKey?: string;

  // Validity of the document (ai-upgrade-plan.md Phần 4, mục E), entered
  // by the admin and copied into the AI service's chunk metadata (on
  // ingest and on every edit — see DocumentService.updateDocument). Dates
  // are calendar dates ("YYYY-MM-DD"), no time zone.
  @Column({ type: 'varchar', length: 100, nullable: true })
  documentNumber: string | null;

  @Column({ type: 'date', nullable: true })
  issuedDate: string | null;

  @Column({ type: 'date', nullable: true })
  effectiveDate: string | null;

  @Column({ type: 'date', nullable: true })
  expiredDate: string | null;

  @Column({
    type: 'enum',
    enum: DocumentValidityStatus,
    default: DocumentValidityStatus.IN_FORCE,
  })
  validityStatus: DocumentValidityStatus;

  // Free text naming the document that replaced this one (e.g. "Luật Đất
  // đai 2024 (31/2024/QH15)") — it may not be in the store at all.
  @Column({ type: 'varchar', length: 255, nullable: true })
  replacedBy: string | null;

  // Which of validityStatus / expiredDate / replacedBy were set by links
  // from newer documents (DocumentRelation), with the value each had
  // before. A field stays "owned" by the links only while it still holds
  // the value they wrote: once the admin types something else by hand it
  // is left alone. See document-relations.ts.
  @Column({ type: 'jsonb', nullable: true })
  linkedValidity: LinkedValidity | null;

  // Not a column: the links to / from other documents, attached by
  // DocumentRelationService.attachLinks for the admin screens.
  links?: DocumentLinks;

  @Column({ default: false })
  isDeleted: boolean;

  // Set by PATCH /documents/:id/cancel-ingestion — the AI service reads
  // this flag itself (connects directly to Postgres, see
  // postgres_chunk_store.py) on every embed-one-chunk loop iteration to
  // know when to stop early. NestJS resets it back to false as soon as
  // processIngestion() finishes (whether cancelled, done, or errored).
  @Column({ default: false })
  cancelRequested: boolean;

  @CreateDateColumn()
  uploadedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => DocumentChunk, (chunk) => chunk.document)
  chunks: DocumentChunk[];
}
