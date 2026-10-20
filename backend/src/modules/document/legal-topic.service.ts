import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DocumentIngestionStatus } from './enums/documentIngestionStatus.enum';

export interface LegalTopic {
  // "Điều 18"
  article: string;
  // "Che giấu tội phạm"
  articleTitle: string;
  documentTitle: string;
}

// Boilerplate articles every law has — true, but useless as a suggested
// question.
const BORING_TITLE_PREFIXES = [
  'Phạm vi điều chỉnh',
  'Đối tượng áp dụng',
  'Giải thích từ ngữ',
  'Hiệu lực',
  'Điều khoản thi hành',
  'Điều khoản chuyển tiếp',
  'Quy định chuyển tiếp',
  'Trách nhiệm thi hành',
  'Tổ chức thực hiện',
];

// Longer titles make long questions; suggestions should read at a glance.
const MAX_TITLE_LENGTH = 60;

// Suggested questions must be answerable, so they're built from articles
// that are actually in the AI's corpus: the article number/title the AI
// service's chunker stores in document_chunks.metadata (see
// ai/src/services/postgres_chunk_store.py), for completed, non-deleted
// documents only. The FE turns each topic into a question.
@Injectable()
export class LegalTopicService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async sample(limit: number): Promise<LegalTopic[]> {
    // Shuffles each document's articles and takes them in rounds (one
    // per document, then a second each, ...), so a long code can't crowd
    // the other documents out of the suggestions.
    return this.dataSource.query<LegalTopic[]>(
      `
      SELECT t.article, t."articleTitle", t."documentTitle"
      FROM (
        SELECT a.*, row_number() OVER (PARTITION BY a.document_id ORDER BY random()) AS round
        FROM (
          SELECT DISTINCT ON (c.document_id, c.metadata->>'article')
            c.document_id,
            c.metadata->>'article' AS article,
            btrim(c.metadata->>'article_title') AS "articleTitle",
            d.title AS "documentTitle"
          FROM document_chunks c
          INNER JOIN documents d ON d.id = c.document_id
          WHERE d."ingestionStatus" = $1
            AND d."isDeleted" = false
            AND c.metadata->>'article' IS NOT NULL
            AND length(btrim(c.metadata->>'article_title')) BETWEEN 8 AND $2
            AND NOT (btrim(c.metadata->>'article_title') ILIKE ANY ($3))
        ) a
      ) t
      ORDER BY t.round, random()
      LIMIT $4
      `,
      [
        DocumentIngestionStatus.COMPLETED,
        MAX_TITLE_LENGTH,
        BORING_TITLE_PREFIXES.map((prefix) => `${prefix}%`),
        limit,
      ],
    );
  }
}
