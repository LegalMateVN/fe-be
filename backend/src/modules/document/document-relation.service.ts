import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { t } from 'src/i18n/messages';
import { AiService, DocumentValidityPayload } from '../ai/ai.service';
import {
  applyLinks,
  DocumentLinks,
  documentLabel,
  LinkedDocumentSummary,
} from './document-relations';
import { validityPayload } from './document-validity';
import { DocumentRelationInputDto } from './dtos/document-relation.dto';
import { DocumentRelation } from './entities/document-relation.entity';
import { Document } from './entities/document.entity';
import { DocumentRelationType } from './enums/documentRelationType.enum';

// Links between documents of the store ("Liên kết văn bản cũ") — see
// document-relations.ts for what a link does to the older document.
@Injectable()
export class DocumentRelationService {
  private readonly logger = new Logger(DocumentRelationService.name);

  constructor(
    @InjectRepository(DocumentRelation)
    private readonly relationRepository: Repository<DocumentRelation>,
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,
    private readonly aiService: AiService,
  ) {}

  // Replaces the whole list of older documents `document` links to.
  // Returns the ids of every older document whose links changed (added,
  // removed or retyped) or that is still linked (its label may have
  // changed), for recomputeTargets.
  async setRelations(
    documentId: number,
    inputs: DocumentRelationInputDto[],
  ): Promise<number[]> {
    await this.validate(documentId, inputs);
    const targetIds = inputs.map((input) => input.documentId);

    const existing = await this.relationRepository.find({
      where: { fromDocumentId: documentId },
    });
    const removed = existing.filter(
      (relation) => !targetIds.includes(relation.toDocumentId),
    );
    if (removed.length > 0) {
      await this.relationRepository.delete(
        removed.map((relation) => relation.id),
      );
    }
    for (const input of inputs) {
      const current = existing.find(
        (relation) => relation.toDocumentId === input.documentId,
      );
      if (!current) {
        await this.relationRepository.insert({
          fromDocumentId: documentId,
          toDocumentId: input.documentId,
          type: input.type,
        });
      } else if (current.type !== input.type) {
        await this.relationRepository.update(current.id, { type: input.type });
      }
    }

    return [
      ...new Set([
        ...removed.map((relation) => relation.toDocumentId),
        ...targetIds,
      ]),
    ];
  }

  // Checked before anything is stored (on upload: before the file goes to
  // MinIO). documentId is null for a document not saved yet.
  async validate(
    documentId: number | null,
    inputs: DocumentRelationInputDto[],
  ): Promise<void> {
    const targetIds = inputs.map((input) => input.documentId);
    if (documentId !== null && targetIds.includes(documentId)) {
      throw new BadRequestException(t('document.relationSelf'));
    }
    if (new Set(targetIds).size !== targetIds.length) {
      throw new BadRequestException(t('document.relationDuplicate'));
    }
    if (targetIds.length > 0) {
      const found = await this.documentRepository.count({
        where: { id: In(targetIds), isDeleted: false },
      });
      if (found !== targetIds.length) {
        throw new BadRequestException(t('document.relationTargetMissing'));
      }
      const reverse =
        documentId === null
          ? 0
          : await this.relationRepository.count({
              where: {
                fromDocumentId: In(targetIds),
                toDocumentId: documentId,
              },
            });
      if (reverse > 0) {
        throw new BadRequestException(t('document.relationCycle'));
      }
    }
  }

  async outgoingTargetIds(documentId: number): Promise<number[]> {
    const relations = await this.relationRepository.find({
      where: { fromDocumentId: documentId },
    });
    return relations.map((relation) => relation.toDocumentId);
  }

  // Every document linked to or from `documentId`.
  async neighbourIds(documentId: number): Promise<number[]> {
    const relations = await this.relationRepository.find({
      where: [{ fromDocumentId: documentId }, { toDocumentId: documentId }],
    });
    return [
      ...new Set(
        relations.map((relation) =>
          relation.fromDocumentId === documentId
            ? relation.toDocumentId
            : relation.fromDocumentId,
        ),
      ),
    ];
  }

  // Brings each older document's validity in line with its incoming links.
  // Writes only the linked columns (update, not save), so columns the AI
  // service writes directly are never overwritten.
  async recomputeTargets(targetIds: number[]): Promise<void> {
    for (const targetId of new Set(targetIds)) {
      const target = await this.documentRepository.findOne({
        where: { id: targetId },
      });
      if (!target) continue;

      const incoming = await this.relationRepository.find({
        where: { toDocumentId: targetId },
        relations: { fromDocument: true },
        order: { id: 'ASC' },
      });
      const { values, linkedValidity } = applyLinks(
        {
          validityStatus: target.validityStatus,
          expiredDate: target.expiredDate,
          replacedBy: target.replacedBy,
        },
        target.linkedValidity,
        incoming.map((relation) => ({
          type: relation.type,
          from: relation.fromDocument,
        })),
      );

      await this.documentRepository.update(targetId, {
        ...values,
        linkedValidity: linkedValidity ?? null,
      });
    }
  }

  // The labels the AI service shows in the document's reference block, and
  // the ids it follows to find amendments.
  async relationPayload(
    documentId: number,
  ): Promise<
    Required<
      Pick<
        DocumentValidityPayload,
        'replaces' | 'amends' | 'amendedBy' | 'amendsIds' | 'amendedByIds'
      >
    >
  > {
    const links = await this.linksFor([documentId]);
    const own = links.get(documentId) ?? emptyLinks();
    return {
      replaces: own.replaces.map(documentLabel),
      amends: own.amends.map(documentLabel),
      amendedBy: own.amendedBy.map(documentLabel),
      amendsIds: own.amends.map((document) => document.id),
      amendedByIds: own.amendedBy.map((document) => document.id),
    };
  }

  // Copies the title, validity and links of each document into the AI
  // service's chunk metadata. Best effort, like DocumentService.updateDocument:
  // a failure is logged and the next edit brings the chunks up to date.
  async pushMetadata(documentIds: number[]): Promise<void> {
    for (const id of new Set(documentIds)) {
      const document = await this.documentRepository.findOne({
        where: { id, isDeleted: false },
      });
      if (!document) continue;
      try {
        const result = await this.aiService.updateDocumentMetadata(id, {
          title: document.title,
          ...validityPayload(document),
          ...(await this.relationPayload(id)),
        });
        this.logger.log(
          `Updated chunk metadata for document id=${id} postgres=${result.postgres_updated} elasticsearch=${result.elasticsearch_updated}`,
        );
      } catch (error) {
        this.logger.error(
          `Document chunk metadata update failed id=${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  // Called right before a document is deleted for good (its links go with
  // it through ON DELETE CASCADE): returns what to refresh afterwards.
  async linkedBeforeDelete(
    documentId: number,
  ): Promise<{ targetIds: number[]; neighbourIds: number[] }> {
    return {
      targetIds: await this.outgoingTargetIds(documentId),
      neighbourIds: await this.neighbourIds(documentId),
    };
  }

  async attachLinks<T extends Document>(documents: T[]): Promise<T[]> {
    if (documents.length === 0) return documents;
    const links = await this.linksFor(documents.map((document) => document.id));
    for (const document of documents) {
      document.links = links.get(document.id) ?? emptyLinks();
    }
    return documents;
  }

  private async linksFor(ids: number[]): Promise<Map<number, DocumentLinks>> {
    const relations = await this.relationRepository.find({
      where: [{ fromDocumentId: In(ids) }, { toDocumentId: In(ids) }],
      relations: { fromDocument: true, toDocument: true },
      order: { id: 'ASC' },
    });
    const result = new Map<number, DocumentLinks>();
    const linksOf = (id: number) => {
      let links = result.get(id);
      if (!links) {
        links = emptyLinks();
        result.set(id, links);
      }
      return links;
    };

    for (const relation of relations) {
      const replaces = relation.type === DocumentRelationType.REPLACES;
      if (ids.includes(relation.fromDocumentId)) {
        const links = linksOf(relation.fromDocumentId);
        (replaces ? links.replaces : links.amends).push(
          summary(relation.toDocument),
        );
      }
      if (ids.includes(relation.toDocumentId)) {
        const links = linksOf(relation.toDocumentId);
        (replaces ? links.replacedBy : links.amendedBy).push(
          summary(relation.fromDocument),
        );
      }
    }
    return result;
  }
}

function emptyLinks(): DocumentLinks {
  return { replaces: [], amends: [], replacedBy: [], amendedBy: [] };
}

function summary(document: Document): LinkedDocumentSummary {
  return {
    id: document.id,
    title: document.title,
    documentNumber: document.documentNumber ?? null,
    isDeleted: document.isDeleted,
  };
}
