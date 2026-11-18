"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";
import * as documentService from "@/services/document.service";
import type {
  DocumentRelationType,
  LegalDocument,
  LinkedDocumentSummary,
} from "@/types/document";

// One link of the form: the older document (kept with its title so the
// row can show it without another request) and how this one changes it.
export interface DocumentRelationRow {
  type: DocumentRelationType;
  document: LinkedDocumentSummary;
}

export const RELATION_TYPE_LABEL_KEY: Record<
  DocumentRelationType,
  TranslationKey
> = {
  replaces: "adminDocuments.relationReplaces",
  amends: "adminDocuments.relationAmends",
};

const RELATION_TYPES = Object.keys(
  RELATION_TYPE_LABEL_KEY,
) as DocumentRelationType[];

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_LIMIT = 8;

export function documentLabel(document: LinkedDocumentSummary): string {
  const number = document.documentNumber?.trim();
  return number && !document.title.includes(number)
    ? `${document.title} (${number})`
    : document.title;
}

// "Liên kết văn bản cũ" in the admin upload / edit form: a list of older
// documents of the store, each with "Thay thế" or "Sửa đổi, bổ sung", and
// a search box to add one. Results are shown inline (not in a popover) so
// they scroll with the dialog body instead of being clipped by it.
export function DocumentRelationsField({
  value,
  onChange,
  excludeId,
  disabled,
}: {
  value: DocumentRelationRow[];
  onChange: (rows: DocumentRelationRow[]) => void;
  // The document being edited: it can't link to itself.
  excludeId?: number;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [newType, setNewType] = useState<DocumentRelationType>("amends");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  // The results with the query they answer: a stale answer (the admin kept
  // typing) is simply not shown.
  const [found, setFound] = useState<{
    query: string;
    items: LegalDocument[];
  }>({ query: "", items: [] });

  useEffect(() => {
    if (!debouncedQuery) return;
    let cancelled = false;
    documentService
      .getDocuments({
        page: 1,
        limit: SEARCH_LIMIT,
        search: debouncedQuery,
        deletedFilter: "active",
      })
      .then(({ items }) => {
        if (!cancelled) setFound({ query: debouncedQuery, items });
      })
      .catch(() => {
        if (!cancelled) setFound({ query: debouncedQuery, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const trimmedQuery = query.trim();
  const isSearching =
    trimmedQuery !== debouncedQuery || found.query !== debouncedQuery;
  const linkedIds = new Set(value.map((row) => row.document.id));
  const candidates = (isSearching ? [] : found.items).filter(
    (doc) => doc.id !== excludeId && !linkedIds.has(doc.id),
  );

  const addDocument = (doc: LegalDocument) => {
    onChange([
      ...value,
      {
        type: newType,
        document: {
          id: doc.id,
          title: doc.title,
          documentNumber: doc.documentNumber,
        },
      },
    ]);
    setQuery("");
  };

  const typeSelect = (
    id: string,
    type: DocumentRelationType,
    onType: (type: DocumentRelationType) => void,
    className: string,
  ) => (
    <Select
      value={type}
      onValueChange={(next) => onType(next as DocumentRelationType)}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        className={className}
        aria-label={t("adminDocuments.relationTypeLabel")}
      >
        <SelectValue>{t(RELATION_TYPE_LABEL_KEY[type])}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {RELATION_TYPES.map((option) => (
          <SelectItem key={option} value={option}>
            {t(RELATION_TYPE_LABEL_KEY[option])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="space-y-2">
          {value.map((row, index) => (
            <li
              key={row.document.id}
              className="flex min-w-0 items-center gap-2 rounded-md border bg-muted/30 p-1.5"
            >
              {typeSelect(
                `relation-type-${row.document.id}`,
                row.type,
                (type) =>
                  onChange(
                    value.map((current, i) =>
                      i === index ? { ...current, type } : current,
                    ),
                  ),
                "h-8 w-40 shrink-0",
              )}
              <span
                className="min-w-0 flex-1 truncate text-sm"
                title={documentLabel(row.document)}
              >
                {documentLabel(row.document)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                disabled={disabled}
                aria-label={t("adminDocuments.relationRemove")}
                title={t("adminDocuments.relationRemove")}
              >
                <X className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        {typeSelect(
          "relation-type-new",
          newType,
          setNewType,
          "w-full sm:w-44 sm:shrink-0",
        )}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="relation-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter would submit the whole document form.
              if (e.key === "Enter") {
                e.preventDefault();
                if (candidates.length > 0) addDocument(candidates[0]);
              }
            }}
            disabled={disabled}
            placeholder={t("adminDocuments.relationSearchPlaceholder")}
            className="pl-8"
            autoComplete="off"
          />
        </div>
      </div>

      {trimmedQuery && (
        <div className="max-h-48 overflow-y-auto rounded-md border">
          {isSearching ? (
            <p className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("adminDocuments.relationSearching")}
            </p>
          ) : candidates.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">
              {t("adminDocuments.relationNoResults")}
            </p>
          ) : (
            <ul role="listbox">
              {candidates.map((doc) => (
                <li key={doc.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="block w-full truncate px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    onClick={() => addDocument(doc)}
                    disabled={disabled}
                    title={documentLabel(doc)}
                  >
                    {documentLabel(doc)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
