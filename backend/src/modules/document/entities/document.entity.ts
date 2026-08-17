import {
  Column,
  CreateDateColumn,
  Entity,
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

  @Column({ nullable: true })
  processedAt?: Date;

  @Column({ default: false })
  isDeleted: boolean;

  @CreateDateColumn()
  uploadedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
