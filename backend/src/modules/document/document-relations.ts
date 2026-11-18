// "Liên kết văn bản cũ": a newer document of the store replaces or amends
// an older one, and the older document's validity follows automatically.
//
// What a link does to the OLDER document:
// - "Thay thế" (replaces): validityStatus = expired; expiredDate = the
//   newer document's effectiveDate when the older one has no expiry date
//   yet; replacedBy = the newer document's label.
// - "Sửa đổi, bổ sung" (amends): validityStatus = partially_expired (an
//   already expired document stays expired); replacedBy lists the amending
//   documents.
// With several links the effects combine: any "replaces" wins over
// "amends", replacedBy lists every linking document (replacing ones first).
//
// Undoing: for each of those three fields the document remembers
// (Document.linkedValidity) the value before the links and the value the
// links wrote. Removing the last link puts back the old value, but only
// for a field that still holds what the links wrote: a value the admin
// typed by hand in the meantime is kept, and the links leave that field
// alone until the last link is removed. (The hand edit is noticed the
// next time the links are recomputed: when a link is added, removed or a
// linking document is edited.)
//
// The free-text replacedBy still works for a document replaced by one
// that isn't in the store: with no links the field is never touched.
import { DocumentRelationType } from './enums/documentRelationType.enum';
import { DocumentValidityStatus } from './enums/documentValidityStatus.enum';

export const LINKED_FIELDS = [
  'validityStatus',
  'expiredDate',
  'replacedBy',
] as const;
export type LinkedField = (typeof LINKED_FIELDS)[number];

export type LinkedValues = {
  validityStatus: DocumentValidityStatus;
  expiredDate: string | null;
  replacedBy: string | null;
};

export type LinkedValidity = Partial<
  Record<LinkedField, { before: string | null; applied: string | null }>
> & {
  // Fields the admin changed by hand while linked: left alone until the
  // last link is removed.
  manual?: LinkedField[];
};

export interface LinkedDocumentSummary {
  id: number;
  title: string;
  documentNumber: string | null;
  isDeleted?: boolean;
}

// Links of one document, both directions, for the admin screens.
export interface DocumentLinks {
  replaces: LinkedDocumentSummary[];
  amends: LinkedDocumentSummary[];
  replacedBy: LinkedDocumentSummary[];
  amendedBy: LinkedDocumentSummary[];
}

export interface IncomingLink {
  type: DocumentRelationType;
  from: {
    title: string;
    documentNumber: string | null;
    effectiveDate: string | Date | null;
  };
}

const REPLACED_BY_MAX_LENGTH = 255;

// "Luật Đất đai 2024 (31/2024/QH15)" — the number is left out when the
// title already contains it.
export function documentLabel(document: {
  title: string;
  documentNumber?: string | null;
}): string {
  const number = document.documentNumber?.trim();
  return number && !document.title.includes(number)
    ? `${document.title} (${number})`
    : document.title;
}

export function toDateString(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.slice(0, 10) : null;
}

// Stored values are all strings (a status, a "YYYY-MM-DD" date or a label).
function normalize(field: LinkedField, value: unknown): string | null {
  if (field === 'expiredDate') return toDateString(value);
  return typeof value === 'string' ? value : null;
}

// What the links want each field to be, given the values the document
// would have without them. undefined = the links don't set this field.
export function desiredLinkedValues(
  base: LinkedValues,
  links: IncomingLink[],
): Partial<LinkedValues> {
  if (links.length === 0) return {};

  const replacing = links.filter(
    (link) => link.type === DocumentRelationType.REPLACES,
  );
  const amending = links.filter(
    (link) => link.type === DocumentRelationType.AMENDS,
  );
  const result: Partial<LinkedValues> = {};

  if (replacing.length > 0) {
    result.validityStatus = DocumentValidityStatus.EXPIRED;
    if (!base.expiredDate) {
      const dates = replacing
        .map((link) => toDateString(link.from.effectiveDate))
        .filter((date): date is string => !!date)
        .sort();
      if (dates.length > 0) result.expiredDate = dates[0];
    }
  } else if (base.validityStatus !== DocumentValidityStatus.EXPIRED) {
    result.validityStatus = DocumentValidityStatus.PARTIALLY_EXPIRED;
  }

  let replacedBy = [...replacing, ...amending]
    .map((link) => documentLabel(link.from))
    .join('; ');
  if (replacedBy.length > REPLACED_BY_MAX_LENGTH) {
    replacedBy = `${replacedBy.slice(0, REPLACED_BY_MAX_LENGTH - 1)}…`;
  }
  result.replacedBy = replacedBy;

  return result;
}

// Applies the links to the older document's current values. Returns the
// new values and the new linkedValidity (null when the links own nothing).
export function applyLinks(
  current: LinkedValues,
  linkedValidity: LinkedValidity | null,
  links: IncomingLink[],
): { values: LinkedValues; linkedValidity: LinkedValidity | null } {
  const values: LinkedValues = { ...current };
  const state: LinkedValidity = { ...(linkedValidity ?? {}) };
  const manual = new Set<LinkedField>(state.manual ?? []);
  delete state.manual;

  // A field the admin changed by hand since the links wrote it is theirs.
  for (const field of LINKED_FIELDS) {
    const owned = state[field];
    if (
      owned &&
      normalize(field, values[field]) !== normalize(field, owned.applied)
    ) {
      delete state[field];
      manual.add(field);
    }
  }
  if (links.length === 0) manual.clear();

  const base = { ...values } as Record<LinkedField, unknown>;
  for (const field of LINKED_FIELDS) {
    if (state[field]) base[field] = state[field].before;
  }

  const desired = desiredLinkedValues(base as LinkedValues, links);
  const output = values as Record<LinkedField, unknown>;

  for (const field of LINKED_FIELDS) {
    const want = manual.has(field) ? undefined : desired[field];
    if (
      want !== undefined &&
      normalize(field, want) !== normalize(field, base[field])
    ) {
      state[field] = {
        before: normalize(field, base[field]),
        applied: normalize(field, want),
      };
      output[field] = want;
    } else if (state[field]) {
      output[field] = base[field];
      delete state[field];
    }
  }

  if (manual.size > 0) state.manual = [...manual];
  return {
    values,
    linkedValidity: Object.keys(state).length > 0 ? state : null,
  };
}
