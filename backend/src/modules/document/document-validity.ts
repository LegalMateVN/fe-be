import { DocumentValidityPayload } from '../ai/ai.service';
import {
  DOCUMENT_VALIDITY_FIELDS,
  DocumentValidityDto,
} from './dtos/document-validity.dto';
import { Document } from './entities/document.entity';

type ValidityFields = Pick<Document, (typeof DOCUMENT_VALIDITY_FIELDS)[number]>;

// The validity fields present in a request (undefined = not sent, left as
// is; null = clear).
export function pickValidity(
  dto: DocumentValidityDto,
): Partial<{ [K in keyof ValidityFields]: ValidityFields[K] | null }> {
  const result: Record<string, unknown> = {};
  for (const field of DOCUMENT_VALIDITY_FIELDS) {
    if (dto[field] !== undefined) result[field] = dto[field];
  }
  return result;
}

// What the AI service stores on every chunk of the document. Always the
// full set, so the chunks match the document exactly after any edit.
export function validityPayload(document: Document): DocumentValidityPayload {
  return {
    documentNumber: document.documentNumber ?? null,
    issuedDate: toDateString(document.issuedDate),
    effectiveDate: toDateString(document.effectiveDate),
    expiredDate: toDateString(document.expiredDate),
    validityStatus: document.validityStatus ?? null,
    replacedBy: document.replacedBy ?? null,
  };
}

// A "date" column comes back from Postgres as "YYYY-MM-DD", but an entity
// built in memory may hold a Date or a full ISO string.
function toDateString(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.slice(0, 10) : null;
}
