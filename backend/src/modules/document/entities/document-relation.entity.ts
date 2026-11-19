import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DocumentRelationType } from '../enums/documentRelationType.enum';
import { Document } from './document.entity';

// A link between two documents of the store, made by the admin: the newer
// document (from) replaces or amends the older one (to). Deleting either
// document for good removes the link (see
// DocumentRelationService.beforePermanentDelete for the validity revert).
@Entity('document_relations')
@Index('IDX_document_relations_from_to', ['fromDocumentId', 'toDocumentId'], {
  unique: true,
})
export class DocumentRelation {
  @PrimaryGeneratedColumn({
    primaryKeyConstraintName: 'PK_document_relations_id',
  })
  id: number;

  @Column({ type: 'int' })
  fromDocumentId: number;

  @ManyToOne(() => Document, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'fromDocumentId',
    foreignKeyConstraintName: 'FK_document_relations_from',
  })
  fromDocument: Document;

  @Index('IDX_document_relations_to')
  @Column({ type: 'int' })
  toDocumentId: number;

  @ManyToOne(() => Document, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'toDocumentId',
    foreignKeyConstraintName: 'FK_document_relations_to',
  })
  toDocument: Document;

  @Column({ type: 'enum', enum: DocumentRelationType })
  type: DocumentRelationType;

  @CreateDateColumn()
  createdAt: Date;
}
