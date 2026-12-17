"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  BrainCircuit,
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit,
  ExternalLink,
  FileOutput,
  FileSpreadsheet,
  FileText,
  Gauge,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Pin,
  RotateCcw,
  Search,
  Send,
  Square,
  SquarePen,
  TextCursorInput,
  Trash2,
  X,
  Zap,
} from "lucide-react";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

import {
  AnswerFeedback,
  canRateMessage,
} from "@/components/answer-feedback";
import { BrandMark } from "@/components/brand-mark";
import { AnswerLinks } from "@/components/answer-links";
import { BookingDraftCard } from "@/components/booking-draft-card";
import { ChatAttachmentViewer } from "@/components/chat-attachment-viewer";
import { DocumentCitationViewer } from "@/components/document-citation-viewer";
import {
  AnswerLawyers,
  LawyerSuggestions,
} from "@/components/lawyer-suggestions";
import { SuggestedQuestions } from "@/components/suggested-questions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { useVoiceInput, VOICE_INPUT_ERROR_KEY } from "@/hooks/use-voice-input";
import { getApiErrorMessage } from "@/lib/api-error";
import type { CitationHints } from "@/lib/document-viewer/citation-match";
import {
  interpolate,
  translate,
  type TranslationKey,
} from "@/lib/i18n/translations";
import { hasMarkdownTable } from "@/lib/markdown-table";
import { buildOfficeViewerUrl } from "@/lib/office-viewer-url";
import { stripDiacritics } from "@/lib/utils";
import * as chatService from "@/services/chat.service";
import { useAuthStore } from "@/store/auth-store";
import { NEW_SESSION_KEY, useChatStore } from "@/store/chat-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";
import { useThinkingLevelStore } from "@/store/thinking-level-store";
import type {
  AttachmentPayload,
  ChatHistoryItem,
  Citation,
  ComposerAttachment,
  Message,
  ThinkingLevelOption,
} from "@/types/chat";
import { usePathname, useRouter } from "next/navigation";

const SEARCH_DEBOUNCE_MS = 500;

// The client's full-page assistant; "/" is the public home page. The
// lawyer portal and the admin area have their own (/lawyer/assistant,
// /admin/assistant), see ChatInterfaceProps.
const ASSISTANT_PATH = "/assistant";

// A lawyer or an admin asks about their own work too (staff-ai-assistant.md):
// their own greeting, and suggestions about their data, one question per
// kind of tool (§5 for lawyers, §11 for admins).
const STAFF_COPY: Record<
  "lawyer" | "admin",
  { welcome: TranslationKey; subtitle: TranslationKey; questions: TranslationKey[] }
> = {
  lawyer: {
    welcome: "staffAssistant.welcome",
    subtitle: "staffAssistant.subtitle",
    questions: [
      "staffAssistant.qSchedule",
      "staffAssistant.qEarnings",
      "staffAssistant.qPending",
      "staffAssistant.qClients",
    ],
  },
  admin: {
    welcome: "adminAssistant.welcome",
    subtitle: "adminAssistant.subtitle",
    questions: [
      "adminAssistant.qPending",
      "adminAssistant.qRevenue",
      "adminAssistant.qTopLawyers",
      "adminAssistant.qAreas",
    ],
  },
};


// Source-viewer panel width (px) — default matches the old "sm:w-150"
// (150 * 4px), resizable within [MIN, MAX], always leaves at least
// MIN_CHAT_AREA_WIDTH for the chat panel on the left so it never gets
// squeezed too narrow.
const DEFAULT_CITATION_PANEL_WIDTH = 600;
const MIN_CITATION_PANEL_WIDTH = 360;
const MAX_CITATION_PANEL_WIDTH = 960;
const MIN_CHAT_AREA_WIDTH = 360;
const CITATION_PANEL_WIDTH_STORAGE_KEY = "legalai:citation-panel-width";

// A FIXED reference for the case where a session has no messages yet — if
// `?? []` were used directly in the selector, every store re-render would
// create a NEW empty array, which useSyncExternalStore/React treats as
// "state changed" forever -> "Maximum update depth exceeded" (React error
// #185).
const EMPTY_MESSAGES: Message[] = [];

// Matches MAX_ATTACHMENTS_PER_MESSAGE on the BE
// (backend/src/modules/chat-messages/dto/create-message.dto.ts) — checked
// early on the FE so the user gets immediate feedback, the BE still
// validates it again independently (the client side is never trusted
// alone).
const MAX_ATTACHMENTS_PER_MESSAGE = 5;

// Word cap for the composer textarea — a message this long is either a
// mistake (should have been a file) or abuse. The BE backs this with its
// own coarse char-based ceiling (see CreateMessageDto.content), this is
// the precise word-based UX limit.
const MAX_INPUT_WORDS = 2000;

// A single paste longer than this is almost always a whole document/
// contract pasted in by mistake, not something meant to be typed inline —
// converted into a .txt attachment instead of dumped into the textarea,
// see handleComposerPaste.
const PASTE_TO_ATTACHMENT_WORD_THRESHOLD = 500;

// Word count = whitespace-separated tokens, not true Vietnamese syllable
// segmentation — good enough to match a user's rough sense of "how many
// words is this", same rough definition already used for the admin's
// targetWords length guidance on the BE.
function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

// Truncates `text` down to at most `maxWords` whitespace-separated
// tokens, keeping the original spacing/newlines between the words it
// keeps (each match below is one "word" plus whatever whitespace follows
// it) instead of collapsing everything to single spaces.
function truncateToWordLimit(text: string, maxWords: number): string {
  const tokens = text.match(/\S+\s*/g);
  if (!tokens || tokens.length <= maxWords) return text;
  return tokens.slice(0, maxWords).join("").trimEnd();
}

// The number/names of levels are admin-CRUD-able (no longer fixed as
// low/medium/high) — an icon can no longer be assigned by a specific key
// like before. Instead, levels are sorted by targetWords (low -> high, see
// ThinkingLevelOption — maxOutputTokens can no longer be used to rank them
// since multiple levels can share the same safety ceiling while only
// differing in target word count) and icons are spread across them: the
// lowest level always gets Zap, the highest always gets BrainCircuit, the
// levels in between use Gauge — still matching the "fast -> deep"
// intuition no matter how many levels the admin adds.
function iconForThinkingLevel(
  option: ThinkingLevelOption,
  sortedByWords: ThinkingLevelOption[],
): typeof Zap {
  const index = sortedByWords.findIndex((o) => o.id === option.id);
  if (index <= 0) return Zap;
  if (index === sortedByWords.length - 1) return BrainCircuit;
  return Gauge;
}

// The "Nguồn"/"Source" label before a citation must follow the ANSWER's
// language (msg.language, detected by the AI service), not the currently
// selected UI language — the two can differ (e.g. the UI is in Vietnamese
// but the user asked in English, so the answer and citations must also be
// in English). The app only supports translating the UI into "vi"/"en", so
// this reduces to exactly those two groups: any non-Vietnamese language is
// treated as "en" instead of trying to translate this label into every
// language the AI could possibly answer in.
function localeForAnswerLanguage(language?: string | null): "vi" | "en" {
  return language?.toLowerCase().startsWith("vietnamese") ? "vi" : "en";
}

// Computes the hints (Article/Clause/Point, or a text excerpt) so
// DocumentCitationViewer can find & scroll to the right spot in the source
// document on its own — same logic previously used to build the query
// string for a "open in new tab" link, now used directly as props for the
// panel that opens right inside the chat (see the Sheet at the end of the
// ChatInterface component).
function citationHints(citation: Citation): CitationHints {
  return {
    article: citation.article,
    clause: citation.clause,
    point: citation.point,
    // content: used as an anchor to disambiguate the correct "Article N"
    // occurrence when that label repeats in multiple places in the text
    // (see findBestArticleMatch in citation-match.ts) — always passed even
    // when article is present, not only for the q branch (the old
    // condition only applied when article was ABSENT).
    content: citation.content,
    q:
      !citation.article && citation.content
        ? citation.content.slice(0, 200)
        : null,
    page: citation.page,
  };
}

const markdownComponents = {
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="leading-relaxed break-words [word-break:break-word] sm:text-base text-sm text-left text-foreground mb-2 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="list-disc pl-5 space-y-1 sm:text-base text-sm text-foreground mb-2 last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="list-decimal pl-5 space-y-1 sm:text-base text-sm text-foreground mb-2 last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="leading-relaxed break-words [word-break:break-word]">
      {children}
    </li>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  em: ({ children }: { children?: React.ReactNode }) => (
    <em className="italic">{children}</em>
  ),
  // A path on this site (the usage guide links pages like "/wallet") opens
  // in place; anything else opens in a new tab.
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) =>
    href?.startsWith("/") && !href.startsWith("//") ? (
      <Link href={href} className="text-primary underline underline-offset-2">
        {children}
      </Link>
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2"
      >
        {children}
      </a>
    ),
  // Markdown table (GFM syntax, needs remarkGfm to parse — without this
  // plugin, "| a | b |" just shows up as raw text, not a real table) —
  // wrapped in an overflow-x-auto div since a table with many columns
  // easily overflows horizontally on small screens, and the chat panel
  // won't scroll horizontally on its own unless wrapped separately.
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="mb-2 last:mb-0 overflow-x-auto">
      <table className="w-full border-collapse text-sm sm:text-base text-foreground">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }: { children?: React.ReactNode }) => (
    <thead className="bg-muted/60">{children}</thead>
  ),
  tr: ({ children }: { children?: React.ReactNode }) => (
    <tr className="border-b border-border last:border-b-0">{children}</tr>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="border border-border px-3 py-1.5 text-left font-semibold whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="border border-border px-3 py-1.5 align-top break-words [word-break:break-word]">
      {children}
    </td>
  ),
};

// GFM table syntax doesn't allow a real line break inside a single cell —
// the model inserts an HTML "<br>" tag to break a line within a cell
// (actually seen in real answers), but react-markdown by default does NOT
// parse raw HTML inside text (safe, protects against XSS from
// model-generated content), so it renders the literal "<br>" text on
// screen.
//
// PREVIOUSLY replaced with "\n" DIRECTLY ON THE RAW STRING before parsing
// — but that breaks table syntax: every GFM table row MUST sit on exactly
// one physical line, so a "\n" inserted inside a cell makes remark-gfm
// stop parsing the table right there, and everything after it (including
// the "|...|" lines that follow) falls back to being a plain paragraph,
// showing the raw "|" characters on screen (the bug observed in an
// Article 1/Article 2 comparison table).
//
// The correct fix: keep "<br>" as-is in the raw string so remark-gfm
// parses the table normally (each row is still one physical line), then
// handle it AFTER the mdast tree already exists — remarkHtmlBreaks below
// turns "<br>" occurrences into a standard mdast "break" node (rendered as
// a real <br/>), working correctly both inside and outside table cells
// since it walks the tree directly, no longer touching the raw markdown
// string.
//
// A real test using unified+remark-parse+remark-gfm (a throwaway script,
// not committed) showed that a standalone "<br>" (not attached to other
// text) is parsed by remark-gfm as an mdast node of type "html" (whose
// value is the literal "<br>"), NOT a "text" node containing the string
// "<br>" — different from the initial assumption, so both node types must
// be checked below, not just "text".
const HTML_BR_RE = /<br\s*\/?>/gi;

function isHtmlBreakNode(
  node: unknown,
): node is { type: "html"; value: string } {
  return (
    typeof node === "object" &&
    node !== null &&
    (node as { type?: unknown }).type === "html" &&
    typeof (node as { value?: unknown }).value === "string" &&
    /^<br\s*\/?>$/i.test((node as { value: string }).value.trim())
  );
}

function splitHtmlBreaks(
  text: string,
): Array<{ type: "text"; value: string } | { type: "break" }> {
  const segments = text.split(HTML_BR_RE);
  if (segments.length === 1) return [{ type: "text", value: text }];

  const parts: Array<{ type: "text"; value: string } | { type: "break" }> = [];
  segments.forEach((segment, i) => {
    if (segment) parts.push({ type: "text", value: segment });
    if (i < segments.length - 1) parts.push({ type: "break" });
  });
  return parts;
}

// Splits the "[[n]]" marker the model inserts right at the citation spot
// (see rule #3 in GENERATION_SYSTEM_PROMPT on the AI service) out of the
// regular text node, replacing it with a dedicated mdast node — uses
// data.hName/hProperties so mdast-util-to-hast (running under the hood
// inside react-markdown) turns it into a custom element
// <citation-ref citationindex="n">, mapped to a dedicated component via
// `components` below. Does NOT use link syntax "[n](citation:n)" as first
// attempted, because react-markdown sanitizes href via urlTransform,
// stripping any unrecognized scheme (keeping only http/https/mailto/tel)
// — "citation:" gets emptied out, so clicking <a href=""> would just
// navigate back to the current page instead of opening the document.
const CITATION_MARKER_RE = /\[\[(\d+)\]\]/g;

interface CitationRefNode {
  type: "citationRef";
  data: { hName: string; hProperties: { citationindex: number } };
}

function isParentNode(node: unknown): node is { children: unknown[] } {
  return (
    typeof node === "object" &&
    node !== null &&
    Array.isArray((node as { children?: unknown }).children)
  );
}

function splitCitationMarkers(
  text: string,
): Array<{ type: "text"; value: string } | CitationRefNode> {
  const parts: Array<{ type: "text"; value: string } | CitationRefNode> = [];
  let lastIndex = 0;
  CITATION_MARKER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CITATION_MARKER_RE.exec(text))) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "citationRef",
      data: {
        hName: "citation-ref",
        // hast/property-information lowercases any attribute name it
        // doesn't recognize -> use a lowercase name up front
        // (citationindex) to avoid a case mismatch when reading props in
        // the component below.
        hProperties: { citationindex: Number(match[1]) },
      },
    });
    lastIndex = match.index + match[0].length;
  }

  if (parts.length === 0) return [{ type: "text", value: text }];
  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }
  return parts;
}

// A hand-written remark plugin (no need for the unist-util-visit
// dependency) — recursively walks the mdast tree, splitting any text node
// containing a "[[n]]" marker into smaller nodes alternating between plain
// text and citationRef.
function remarkCitationRefs() {
  return (tree: unknown) => {
    const walk = (node: unknown): void => {
      if (!isParentNode(node)) return;

      const nextChildren: unknown[] = [];
      for (const child of node.children) {
        if (
          child &&
          typeof child === "object" &&
          (child as { type?: string }).type === "text" &&
          typeof (child as { value?: unknown }).value === "string"
        ) {
          nextChildren.push(
            ...splitCitationMarkers((child as { value: string }).value),
          );
        } else {
          walk(child);
          nextChildren.push(child);
        }
      }
      node.children = nextChildren;
    };

    walk(tree);
  };
}

// A remark plugin similar to remarkCitationRefs above — turns "<br>"
// occurrences (a standalone "html" node, or mixed into text — see
// isHtmlBreakNode/splitHtmlBreaks) into a standard mdast "break" node.
// Runs on the mdast tree AFTER remark-gfm has already parsed the table, so
// it doesn't affect table syntax.
function remarkHtmlBreaks() {
  return (tree: unknown) => {
    const walk = (node: unknown): void => {
      if (!isParentNode(node)) return;

      const nextChildren: unknown[] = [];
      for (const child of node.children) {
        if (isHtmlBreakNode(child)) {
          nextChildren.push({ type: "break" });
        } else if (
          child &&
          typeof child === "object" &&
          (child as { type?: string }).type === "text" &&
          typeof (child as { value?: unknown }).value === "string"
        ) {
          nextChildren.push(
            ...splitHtmlBreaks((child as { value: string }).value),
          );
        } else {
          walk(child);
          nextChildren.push(child);
        }
      }
      node.children = nextChildren;
    };

    walk(tree);
  };
}

// citation.index is the AI service's internal search ranking for THIS
// particular question (e.g. 4, 5 — since more documents get retrieved than
// the model ends up citing), not a stable sequence number — logically
// correct but confusing in the UI (the first badge showing "4" instead of
// "1"). Renumbered ONLY for display, following the order citations appear
// in the message's array — the real citation.index is never changed
// (still needed to match the "[[n]]" marker the model inserts inline to
// the right citation).
function buildCitationDisplayNumbers(
  citations: Citation[],
): Map<number, number> {
  return new Map(citations.map((c, i) => [c.index, i + 1] as const));
}

// markdownComponents is shared across every message, but "citation-ref"
// specifically needs to know the citations of the EXACT message currently
// being rendered to match marker -> citation, so it must be rebuilt per
// message instead of reusing the static object above directly.
function buildAnswerMarkdownComponents(
  citationsByIndex: Map<number, Citation>,
  displayNumberByIndex: Map<number, number>,
  onOpenCitation: (citation: Citation) => void,
): typeof markdownComponents & Record<string, React.ElementType> {
  return {
    ...markdownComponents,
    "citation-ref": ({ citationindex }: { citationindex?: number }) => {
      if (citationindex === undefined) return null;

      // While streaming, text chunks arrive before the "citations" event
      // (see AskService.ask_stream), so citationsByIndex can still be
      // empty right when the marker first appears — shows a static,
      // non-clickable number, and automatically becomes clickable as soon
      // as citations arrive on the next render.
      const citation = citationsByIndex.get(citationindex);
      const displayNumber = displayNumberByIndex.get(citationindex) ?? citationindex;
      const badgeClassName =
        "ml-1 inline-flex h-4 min-w-4 -translate-y-[1px] items-center justify-center rounded-full px-1 align-middle text-[10px] font-semibold leading-none no-underline transition-colors";

      if (citation?.url) {
        // A web search result (see Citation.source_type) — no document
        // to open in the side panel, so link to the original page.
        return (
          <a
            href={citation.url}
            target="_blank"
            rel="noopener noreferrer"
            title={citation.site ?? citation.document_title ?? undefined}
            className={`${badgeClassName} cursor-pointer bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300`}
          >
            {displayNumber}
          </a>
        );
      }

      if (!citation || !citation.document_id) {
        return (
          <span className={`${badgeClassName} bg-muted text-muted-foreground`}>
            {displayNumber}
          </span>
        );
      }

      return (
        <button
          type="button"
          onClick={() => onOpenCitation(citation)}
          title={citation.text || citation.document_title || undefined}
          className={`${badgeClassName} cursor-pointer bg-primary/10 text-primary hover:bg-primary/20`}
        >
          {displayNumber}
        </button>
      );
    },
  };
}

// The source list at the end of an answer — collapsed by default into a
// single button showing the source count, clicking it expands the full
// list (instead of always showing the whole list like before, which got
// cluttered when an answer cites many sources). The inline marker above is
// the main way to quickly open one specific source; this list is only for
// reviewing every source at once.
function AnswerSources({
  citations,
  language,
  onOpenCitation,
}: {
  citations: Citation[];
  language?: string | null;
  onOpenCitation: (citation: Citation) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const answerLocale = localeForAnswerLanguage(language);

  return (
    <div className="mt-2 mb-1">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold leading-none text-primary transition-colors hover:bg-primary/20"
      >
        {translate(answerLocale, "chat.citationPrefix")} ({citations.length})
        <ChevronDown
          className={`w-3 h-3 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <div className="mt-1.5 space-y-1">
          {citations.map((citation, cIdx) => {
            const label =
              citation.text ||
              citation.document_title ||
              translate(answerLocale, "chat.citationFallback");

            if (citation.url) {
              // A web search result — opens the original page in a new
              // tab, tagged so it isn't mistaken for LegalMateVN's own
              // legal document store.
              return (
                <p
                  key={cIdx}
                  className="leading-relaxed break-words [word-break:break-word] sm:text-base text-sm text-foreground"
                >
                  <span className="mr-1 text-muted-foreground">{cIdx + 1}.</span>
                  <span className="mr-1.5 inline-flex -translate-y-[1px] items-center rounded-full bg-amber-500/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold leading-none text-amber-700 dark:text-amber-300">
                    {translate(answerLocale, "chat.webSource")}
                  </span>
                  <a
                    href={citation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={translate(answerLocale, "chat.webSourceHint")}
                    className="text-primary underline underline-offset-2"
                  >
                    {label}
                  </a>
                </p>
              );
            }

            // No longer repeats "Nguồn:" before every line — the collapse
            // button above already makes it clear this is the source list
            // ("Nguồn (n)"), repeating the prefix on every line was both
            // redundant and made the layout look bad: long labels
            // (chunk_level=point is always long since it combines both
            // article+article_title) often got pushed entirely to the
            // next line, leaving "Nguồn:" stranded alone above — per user
            // feedback.
            //
            // The sequence number (cIdx + 1) matches exactly the inline
            // citation badge in the answer (see buildCitationDisplayNumbers
            // — the same order they appear in this citations array), so
            // the user can cross-reference the two easily instead of just
            // an unnumbered list.
            return (
              <p
                key={cIdx}
                className="leading-relaxed break-words [word-break:break-word] sm:text-base text-sm text-foreground"
              >
                <span className="mr-1 text-muted-foreground">{cIdx + 1}.</span>
                {citation.document_id ? (
                  <button
                    type="button"
                    onClick={() => onOpenCitation(citation)}
                    className="cursor-pointer text-left text-primary underline underline-offset-2"
                  >
                    {label}
                  </button>
                ) : (
                  label
                )}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

// An image attachment, shown SEPARATED from the user message's colored
// bubble (see where it's used below) — not object-cover (which crops the
// image) but object-contain inside a fixed square cell, showing the WHOLE
// image, with any leftover space in the cell filled by a dim background.
// Clicking the image opens a larger lightbox in the middle of the screen
// (via onOpen, see lightboxImage in ChatInterface). `previewUrl` (a local
// blob) only exists right at send time (see onSubmit) — for a message
// loaded back from the BE's history (no previewUrl), it fetches a
// presigned URL from the view-url endpoint itself. If the fetch fails
// (e.g. the file was already cleaned up from Minio) it quietly falls back
// to a filename chip, without blocking the whole message bubble.
function SentImageAttachment({
  objectKey,
  fileName,
  previewUrl,
  onOpen,
}: {
  objectKey: string;
  fileName: string;
  previewUrl?: string;
  onOpen: (url: string, fileName: string) => void;
}) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    previewUrl ?? null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (previewUrl) return;

    let cancelled = false;
    chatService
      .getAttachmentViewUrl(objectKey)
      .then((url) => {
        if (!cancelled) setResolvedUrl(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [objectKey, previewUrl]);

  if (failed || !resolvedUrl) {
    return (
      <div className="flex items-center gap-1.5 bg-muted border border-border rounded-lg px-2 py-1 max-w-50">
        {failed ? (
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
        )}
        <span className="text-xs truncate">{fileName}</span>
      </div>
    );
  }

  return (
    // No longer forces a fixed square frame — width/height follow the
    // original image naturally (only capped by max-w/max-h), a landscape
    // image ends up wide+short, a portrait one narrow+tall, matching how
    // ChatGPT displays image attachments.
    <button
      type="button"
      onClick={() => onOpen(resolvedUrl, fileName)}
      className="block max-w-52 sm:max-w-72 rounded-xl overflow-hidden shrink-0 cursor-zoom-in"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedUrl}
        alt={fileName}
        className="block w-auto h-auto max-w-full max-h-52 sm:max-h-72 object-contain"
      />
    </button>
  );
}

// Icon color by mimeType — purely a visual distinction (PDF red, everything
// else blue, matching the common convention in file/office apps), does NOT
// change the subtitle under the filename (always a generic "Document",
// like ChatGPT's attachment card — see SentFileAttachment).
const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ATTACHMENT_TYPE_ACCENT: Record<string, string> = {
  "application/pdf":
    "bg-red-500/10 text-red-600 dark:bg-red-500/15 dark:text-red-400",
  [DOCX_MIME_TYPE]:
    "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
};
const DEFAULT_ATTACHMENT_ACCENT =
  "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400";

// A file card (PDF/DOC/TXT...) attached to an ALREADY-SENT message — stands
// on its own (not nested inside the colored bubble, see where it's called),
// styled as a white/neutral card + colored square icon like ChatGPT,
// instead of a small chip cramming text in. Clicking it opens the file
// viewer panel on the right (onOpen, see handleOpenAttachment in
// ChatInterface) — that panel (ChatAttachmentViewer) is where the presigned
// URL actually gets resolved + rendered by mimeType, here it only needs to
// know how to open the panel.
function SentFileAttachment({
  fileName,
  mimeType,
  onOpen,
}: {
  fileName: string;
  mimeType: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const accentClass = ATTACHMENT_TYPE_ACCENT[mimeType] ?? DEFAULT_ATTACHMENT_ACCENT;

  return (
    <button
      type="button"
      onClick={onOpen}
      title={fileName}
      className="flex w-56 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left shadow-sm transition-colors hover:bg-accent sm:w-64"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}
      >
        <FileText className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {fileName}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {t("chat.attachmentTypeDocument")}
        </span>
      </span>
    </button>
  );
}

interface ChatListItemProps {
  chat: ChatHistoryItem;
  isActive: boolean;
  isPinned: boolean;
  isDragging: boolean;
  // This session has an answer generating in the background (which may
  // NOT be the session currently being viewed) — shows a pulsing dot to
  // indicate the AI is still working there.
  isGenerating: boolean;
  showDropIndicatorAbove: boolean;
  onSelect: () => void;
  onTogglePin: (e: React.MouseEvent) => void;
  onRename: (title: string) => void;
  onRequestDelete: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOverSelf: () => void;
  onDropBefore: () => void;
}

function ChatListItem({
  chat,
  isActive,
  isPinned,
  isDragging,
  isGenerating,
  showDropIndicatorAbove,
  onSelect,
  onTogglePin,
  onRename,
  onRequestDelete,
  onDragStart,
  onDragEnd,
  onDragOverSelf,
  onDropBefore,
}: ChatListItemProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(chat.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const startEditing = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue(chat.title);
    setIsEditing(true);
  };

  const commitEdit = () => {
    setIsEditing(false);
    onRename(editValue);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditValue(chat.title);
  };

  if (isEditing) {
    return (
      <div className="w-full flex items-center gap-3 px-3 py-3 rounded-lg bg-accent">
        <MessageSquare className="w-4 h-4 flex-shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            if (e.key === "Escape") cancelEdit();
          }}
          onBlur={commitEdit}
          className="flex-1 min-w-0 bg-transparent text-sm text-foreground outline-none border-b border-primary"
        />
      </div>
    );
  }

  return (
    <>
      {showDropIndicatorAbove && (
        <div className="h-0.5 mx-3 my-0.5 rounded-full bg-red-500" />
      )}
      <Button
        variant="ghost"
        onClick={onSelect}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          onDragStart();
        }}
        onDragEnd={onDragEnd}
        onDragOver={(e) => {
          e.preventDefault();
          onDragOverSelf();
        }}
        onDrop={(e) => {
          e.preventDefault();
          onDropBefore();
        }}
        className={`w-full justify-between px-3 py-6 rounded-lg font-normal group transition-colors cursor-grab active:cursor-grabbing ${
          isDragging ? "opacity-40" : ""
        } ${
          isActive
            ? "bg-primary/10 text-primary"
            : "hover:bg-accent text-foreground"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <MessageSquare
            className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`}
          />
          <span className="truncate text-sm">{chat.title}</span>
          {isGenerating && !isActive && (
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse flex-shrink-0" />
          )}
        </div>
        <div className="hidden group-hover:flex items-center gap-0.5 flex-shrink-0">
          <div
            onClick={startEditing}
            className="p-1 hover:bg-background/60 rounded text-muted-foreground hover:text-foreground"
            title={t("chat.rename")}
          >
            <Edit className="w-3.5 h-3.5" />
          </div>
          <div
            onClick={onTogglePin}
            className="p-1 hover:bg-background/60 rounded text-muted-foreground hover:text-foreground"
            title={isPinned ? t("chat.unpin") : t("chat.pin")}
          >
            <Pin
              className={`w-3.5 h-3.5 ${isPinned ? "fill-current text-primary" : ""}`}
            />
          </div>
          <div
            onClick={(e) => {
              e.stopPropagation();
              onRequestDelete();
            }}
            className="p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive"
            title={t("chat.delete")}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </div>
        </div>
      </Button>
    </>
  );
}

interface ChatInterfaceProps {
  // The chat session SLUG from the route /assistant/sessions/[slug] (not
  // the id — see ChatSession.slug on the BE, to avoid exposing an
  // incrementing id in the URL) — undefined while on the "/assistant"
  // route (nothing selected yet / on the new-conversation screen). In the
  // widget it comes from chat-widget-store instead of the URL, with the
  // same meaning. Comments below say "/" and "/sessions/[id]" for these
  // two states. The variable name is kept as "routeSessionId" to avoid
  // having to update every comment below that refers to it — anywhere the
  // REAL ID is needed must resolve it via resolvedRouteSessionId, not use
  // this value directly.
  routeSessionId?: string;
  // All fill their container. "page" = the full /assistant page, under
  // the site header (components/site/site-shell.tsx), which also has the
  // account menu. "widget" = the floating panel (components/chat-widget.tsx):
  // the session list and source viewer overlay the chat instead of pushing
  // it, and switching sessions never changes the URL. "overlay" = laid out
  // like the page, but over another page of the admin area
  // (components/assistant-overlay.tsx), so like the widget it never
  // changes the URL, and it has a close button.
  variant?: "page" | "widget" | "overlay";
  // Where the full page lives: "/assistant" for clients, "/lawyer/assistant"
  // in the lawyer portal, "/admin/assistant" in the admin area. Sessions
  // open at `${basePath}/sessions/[slug]`, and the widget's expand button
  // goes there unless `onExpand` is given.
  basePath?: string;
  // The widget's expand button, when it opens something else than the
  // full page (the portals' overlay).
  onExpand?: () => void;
}

export default function ChatInterface({
  routeSessionId,
  variant = "page",
  basePath = ASSISTANT_PATH,
  onExpand,
}: ChatInterfaceProps) {
  // The small panel's layout.
  const isWidget = variant === "widget";
  // Shown over another page: the conversation lives in chat-widget-store
  // rather than in the URL, and the tab title is that page's.
  const isDetached = variant !== "page";
  const messages = useChatStore(
    (state) =>
      state.messagesBySession[state.activeSessionId ?? NEW_SESSION_KEY] ??
      EMPTY_MESSAGES,
  );
  // "Answer is generating" for the EXACT session being viewed — doesn't use
  // state.isLoading (which now only means "fetching history" inside
  // selectSession), since that used to be a global field that got
  // overwritten when switching sessions while the AI was still answering
  // (see the note in chat-store.ts).
  const isGenerating = useChatStore(
    (state) =>
      !!state.generatingSessionIds[state.activeSessionId ?? NEW_SESSION_KEY],
  );
  // For the pulsing dot in the sidebar — which session is generating in
  // the background (not the one currently being viewed).
  const generatingSessionIds = useChatStore(
    (state) => state.generatingSessionIds,
  );
  const error = useChatStore((state) => state.error);
  const chatHistory = useChatStore((state) => state.chatHistory);
  const activeSessionId = useChatStore((state) => state.activeSessionId);
  // No real session selected yet (app just opened) or currently in a draft
  // session with no messages sent — shows a claude.ai/new-style welcome
  // screen with the input centered. As soon as the first message is sent,
  // activeSessionId becomes a real id -> automatically returns to the
  // normal layout (input at the bottom, messages scrolling above).
  // Declared early since a few effects below (measuring the scrollbar)
  // need it before the point where it used to be defined.
  const isNewConversation = activeSessionId === null || activeSessionId < 0;
  const messagesCursor = useChatStore((state) => state.messagesCursor);
  const isLoadingMoreMessages = useChatStore(
    (state) => state.isLoadingMoreMessages,
  );
  const loadOlderMessages = useChatStore((state) => state.loadOlderMessages);
  const sessionsCursor = useChatStore((state) => state.sessionsCursor);
  const isLoadingMoreSessions = useChatStore(
    (state) => state.isLoadingMoreSessions,
  );
  const loadOlderSessions = useChatStore((state) => state.loadOlderSessions);
  const fetchSessions = useChatStore((state) => state.fetchSessions);
  const selectSession = useChatStore((state) => state.selectSession);
  const createNewSession = useChatStore((state) => state.createNewSession);
  const togglePinStore = useChatStore((state) => state.togglePin);
  const renameSession = useChatStore((state) => state.renameSession);
  const deleteSession = useChatStore((state) => state.deleteSession);
  const reorderSession = useChatStore((state) => state.reorderSession);
  const sendMessage = useChatStore((state) => state.sendMessage);
  const stopGenerating = useChatStore((state) => state.stopGenerating);
  const setDraft = useChatStore((state) => state.setDraft);
  const setDraftAttachments = useChatStore(
    (state) => state.setDraftAttachments,
  );
  const thinkingLevelOptions = useThinkingLevelStore((state) => state.options);
  const selectedThinkingLevelId = useThinkingLevelStore(
    (state) => state.selectedId,
  );
  const setSelectedThinkingLevelId = useThinkingLevelStore(
    (state) => state.setSelectedId,
  );
  const fetchThinkingLevelOptions = useThinkingLevelStore(
    (state) => state.fetchOptions,
  );

  const setWidgetSessionSlug = useChatWidgetStore(
    (state) => state.setSessionSlug,
  );
  const closeWidget = useChatWidgetStore((state) => state.close);
  const collapseOverlay = useChatWidgetStore((state) => state.collapse);

  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const { t, locale } = useTranslation();

  useEffect(() => {
    fetchThinkingLevelOptions();
  }, [fetchThinkingLevelOptions]);

  // A stable key for a session/draft — shared with store.drafts so an
  // unsent draft survives switching sessions (see the note in
  // chat-store.ts::drafts; "/" and "/sessions/[id]" are two different
  // page.tsx files, so Next.js fully unmounts this component every time
  // it switches between them). Prefers routeSessionId (available
  // immediately from the URL, no need to wait for a sync effect) for a
  // real session; "new" when no session has ever been selected
  // (activeSessionId is still null, even before the first draft session
  // is created).
  //
  // On the "/" route (routeSessionId undefined), DELIBERATELY ignores
  // activeSessionId if it's currently a REAL (positive) id — the URL sync
  // effect below (~line 758) ALWAYS resets a positive id back to null
  // while on "/", but that runs INSIDE an effect (after commit), not
  // before this component's first render/re-render. There are 2 scenarios
  // where a positive id can "leak" onto "/" before that effect gets a
  // chance to run: (1) RIGHT AT THE MOMENT of clicking to select a
  // different session — handleSelectSession() calls selectSession(),
  // updating activeSessionId BEFORE router.replace() finishes, so the OLD
  // instance (still mounted on "/") sees activeSessionId change while
  // routeSessionId hasn't changed yet; (2) a NEW instance mounts on "/"
  // again after leaving a real session — the first render reads the old
  // activeSessionId (not yet reset) before the effect runs. Without
  // guarding against this, draftKey would jump to that exact id and then
  // jump back to "new" right after — enough to cause a real glitch: those
  // 2 renders make the resync effect (~line 627) read that other
  // session's empty draft by mistake and overwrite the real draft
  // currently sitting under "new" (this actually happened, caught during
  // testing). Since the URL->store effect ALWAYS clears a positive id off
  // "/" right afterward, a positive id appearing while on "/" is never a
  // valid state to key a draft by — treat it as if it never existed, and
  // use "new" directly.
  const draftKeyActiveSessionId =
    activeSessionId !== null && activeSessionId > 0 ? null : activeSessionId;
  // routeSessionId is now a SLUG, but drafts/draftAttachments in the store
  // are still keyed by the REAL id as a string (see deleteSession in
  // chat-store.ts: `state.drafts[String(id)]`) — resolved back to the
  // real id here using the already-loaded chatHistory cache (always
  // available when navigating within the SPA, see navigateToSession). On
  // a cache miss (opening the URL directly, before fetchSessions
  // finishes), temporarily uses the slug itself as the key — no old draft
  // can match this key so it's harmless, and the URL sync effect below
  // will pick the right session automatically as soon as it resolves.
  const resolvedRouteSessionIdStr = useMemo(() => {
    if (routeSessionId === undefined) return undefined;
    const cached = chatHistory.find((chat) => chat.slug === routeSessionId);
    return cached ? String(cached.id) : routeSessionId;
  }, [routeSessionId, chatHistory]);
  const draftKey =
    resolvedRouteSessionIdStr ?? String(draftKeyActiveSessionId ?? "new");

  const [inputValue, setInputValue] = useState<string>(
    () => useChatStore.getState().drafts[draftKey] ?? "",
  );
  // Re-syncs when draftKey changes WHILE the component stays mounted (in
  // case Next.js reuses the same instance across two "/sessions/[id]"
  // routes with different ids instead of fully unmounting) — the full
  // unmount case is already handled correctly by the lazy initializer
  // above, this effect only covers the additional non-unmount case.
  useEffect(() => {
    setInputValue(useChatStore.getState().drafts[draftKey] ?? "");
    setAttachments(useChatStore.getState().draftAttachments[draftKey] ?? []);
    setPasteNotice(null);
    // The cursor defaults to jumping to the start of the text when React
    // sets `value` programmatically (unlike typing by hand, where the
    // browser keeps the cursor position correctly) — waits one animation
    // frame for the textarea DOM to finish updating with the new value
    // before moving the cursor to the end, so the user can keep typing
    // right away without needing to click again.
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const handleInputChange = (value: string) => {
    const capped =
      countWords(value) > MAX_INPUT_WORDS
        ? truncateToWordLimit(value, MAX_INPUT_WORDS)
        : value;
    setInputValue(capped);
    setDraft(draftKey, capped);
    setPasteNotice(null);
  };

  // Uploads + resolves (reads/OCRs) RIGHT WHEN a file is selected (doesn't
  // wait for Send) — see handleAttachmentsSelected. `attachments` now
  // tracks each file's status (uploading/ready/error), no longer a raw
  // File[]. Lazily initialized from draftAttachments so it survives a
  // remount (same as inputValue above).
  const [attachments, setAttachments] = useState<ComposerAttachment[]>(
    () => useChatStore.getState().draftAttachments[draftKey] ?? [],
  );
  // Syncs BACK (local -> store) every time `attachments` changes —
  // separated into its own effect instead of calling setDraftAttachments
  // directly inside setAttachments's updater callback (that was tried
  // before, and caused a real React error: "Cannot update a component
  // while rendering a different component", because that callback runs
  // right during the render phase while React is processing the state
  // update, and calling another setState — even on an external store —
  // from there gets treated as "setState while rendering"). This effect
  // always runs AFTER commit, which is safe.
  useEffect(() => {
    setDraftAttachments(draftKey, attachments);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachments, draftKey]);
  const hasBlockingAttachment = attachments.some(
    (a) => a.status === "uploading" || a.status === "error",
  );
  // Shows a brief warning when the selection exceeds the limit — turns
  // off automatically on the next action (adding/removing a file), no
  // separate timer needed.
  const [attachmentLimitHit, setAttachmentLimitHit] = useState(false);
  // What the last "convert to text" of a pasted file left to say (see
  // convertPasteToText); gone on the next keystroke or send.
  const [pasteNotice, setPasteNotice] = useState<
    | { kind: "noRoom" }
    | { kind: "trimmed"; dropped: number; previousText: string; file: File }
    | null
  >(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Voice input via the browser's built-in Web Speech API, shared with the
  // consultation chat's composer (hooks/use-voice-input.ts).
  const voiceInput = useVoiceInput({
    locale,
    text: inputValue,
    onText: handleInputChange,
  });
  const isVoiceListening = voiceInput.listening;
  const voiceError = voiceInput.error
    ? t(VOICE_INPUT_ERROR_KEY[voiceInput.error])
    : null;
  const stopVoiceInput = voiceInput.stop;
  const handleMicClick = voiceInput.toggle;
  const [copiedMessageId, setCopiedMessageId] = useState<
    string | number | null
  >(null);
  // Waiting for the BE to convert the answer to .docx (LibreOffice takes a
  // few seconds) — see handleExportMessage, used to show a spinner/disable
  // the exact item being clicked.
  const [exportingMessageId, setExportingMessageId] = useState<
    string | number | null
  >(null);
  // Why the last export of a message failed, shown under that answer —
  // it used to fail silently, the spinner just stopping.
  const [exportError, setExportError] = useState<{
    messageId: string | number;
    message: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const debouncedSearchQuery = useDebouncedValue(
    searchQuery,
    SEARCH_DEBOUNCE_MS,
  );
  const [showScrollButton, setShowScrollButton] = useState<boolean>(false);
  // The widget is too narrow to keep the session list open beside the
  // chat, so it always starts closed there.
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(
    () =>
      !isWidget && (typeof window === "undefined" || window.innerWidth >= 768),
  );
  const [deletingChat, setDeletingChat] = useState<ChatHistoryItem | null>(
    null,
  );
  const [isDeletingChat, setIsDeletingChat] = useState<boolean>(false);
  // The citation currently open in the source panel (slides in from the
  // right, pushing the layout — see the JSX at the end of the component) —
  // null when the panel is closed. The document title is kept separate
  // since it's only known after DocumentCitationViewer finishes fetching
  // (see onTitleChange).
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [activeCitationTitle, setActiveCitationTitle] = useState<string | null>(
    null,
  );
  // The file attachment (NOT an image — images have their own lightbox,
  // see lightboxImage) currently open in the right panel — SHARES the same
  // sliding panel as activeCitation above (2 mutually exclusive states:
  // opening one closes the other, see handleOpenAttachment/the panel JSX
  // at the end of the component), no longer opens a new tab.
  const [activeAttachment, setActiveAttachment] = useState<{
    objectKey: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  // The image attachment currently viewed enlarged (clicked from its
  // thumbnail in SentImageAttachment) — null when the lightbox is closed,
  // see the <Dialog> at the end of the component.
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  // The source-viewer panel's width (only applies from sm breakpoint up —
  // see handleCitationPanelResizeStart), remembered across opens via
  // localStorage so it doesn't need to be resized every time. Lazily
  // initialized like isSidebarOpen above.
  const [citationPanelWidth, setCitationPanelWidth] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_CITATION_PANEL_WIDTH;
    const stored = Number(
      window.localStorage.getItem(CITATION_PANEL_WIDTH_STORAGE_KEY),
    );
    return Number.isFinite(stored) && stored >= MIN_CITATION_PANEL_WIDTH
      ? stored
      : DEFAULT_CITATION_PANEL_WIDTH;
  });
  // Turns off transition-width while actively dragging — otherwise the
  // panel would "chase" the mouse with a 300ms delay (the transition is
  // meant for the open/close animation) instead of tracking every dragged
  // pixel immediately.
  const [isResizingCitationPanel, setIsResizingCitationPanel] =
    useState(false);

  // Drags the panel's left edge to resize it — dragging left (clientX
  // decreasing) must WIDEN the panel (it sits on the right side of the
  // screen), so delta is startX minus the current clientX, not the other
  // way around. Registers the listener directly on window (not through
  // React state) since mousemove fires continuously while dragging,
  // avoiding re-rendering the whole component tree beyond what needs
  // updating.
  const handleCitationPanelResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = citationPanelWidth;
    const maxWidth = Math.min(
      MAX_CITATION_PANEL_WIDTH,
      window.innerWidth - MIN_CHAT_AREA_WIDTH,
    );
    let latestWidth = startWidth;

    setIsResizingCitationPanel(true);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = startX - moveEvent.clientX;
      latestWidth = Math.min(
        maxWidth,
        Math.max(MIN_CITATION_PANEL_WIDTH, startWidth + delta),
      );
      setCitationPanelWidth(latestWidth);
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      setIsResizingCitationPanel(false);
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
      try {
        window.localStorage.setItem(
          CITATION_PANEL_WIDTH_STORAGE_KEY,
          String(latestWidth),
        );
      } catch {
        // localStorage may be blocked (private browsing, etc.) — ignore
        // it, only loses the ability to remember the width next time, no
        // effect on this current drag.
      }
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // The panel is a plain div (not Dialog/Sheet), so it doesn't automatically
  // support the Esc key to close like before — added back for the usual
  // muscle memory, only while the panel is open (citation or attachment,
  // sharing the same panel — see activeAttachment above).
  useEffect(() => {
    if (!activeCitation && !activeAttachment) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveCitation(null);
        setActiveCitationTitle(null);
        setActiveAttachment(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeCitation, activeAttachment]);
  const [draggedChatId, setDraggedChatId] = useState<number | null>(null);
  // "pinned-<id>" / "recent-<id>": the red indicator bar shows RIGHT ABOVE
  // that item.
  // "pinned-end" / "recent-end": the red indicator bar shows at the end of
  // that group's list.
  const [dropIndicatorKey, setDropIndicatorKey] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  const sessionListRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // true while older messages are being prepended to the list (lazy load)
  // — blocks the auto-scroll-to-bottom effect below from jumping around
  // erratically just because `messages` changed.
  const isLoadingOlderRef = useRef(false);
  // true on the first time `messages` changes after opening/switching a
  // session (including the very first load on page mount) — that time
  // must jump STRAIGHT to the bottom (behavior "auto"), not animate
  // "smooth", since a whole page of messages is being loaded at once and
  // scrollIntoView(smooth) can easily get interrupted mid-animation while
  // the layout is still settling, giving the feeling of stopping in the
  // middle of the screen instead of reaching the bottom.
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    isInitialLoadRef.current = true;
  }, [activeSessionId]);

  // The browser tab's name follows the currently open conversation's title
  // (like Gemini/ChatGPT) — not the fixed "LegalMateVN" name in
  // app/layout.tsx (that's now only a fallback while no session is open,
  // e.g. the "New conversation" screen). Updated both when activeSessionId
  // changes (switching sessions) AND whenever the open session's own title
  // changes (typed out gradually char by char from the title_chunk/
  // title_done events — see chat-store.ts), so it depends on `chatHistory`
  // too, not just activeSessionId. See hooks/use-document-title.ts for why
  // a MutationObserver is needed instead of just assigning document.title
  // once.
  const activeSessionTitle = chatHistory.find(
    (chat) => chat.id === activeSessionId,
  )?.title;
  // The widget sits on another page, which keeps its own tab title.
  useDocumentTitle(isDetached ? null : activeSessionTitle || "LegalMateVN AI");

  // The current browser/OS's real scrollbar width (varies by machine, and
  // is 0 when the content isn't tall enough to scroll yet) — measured
  // directly instead of guessing a fixed number, so the header leaves
  // exactly this much space and doesn't overlap the scrollbar.
  const [scrollbarWidth, setScrollbarWidth] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      const el = scrollContainerRef.current;
      setScrollbarWidth(el ? el.offsetWidth - el.clientWidth : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [messages, isNewConversation]);

  // The composer/footer now sits OVERLAID (absolute, bottom-0) on top of
  // main's bottom instead of being a flex sibling taking up its own space
  // — so main is always exactly as tall as the rest of the column (its
  // real vertical scrollbar runs all the way down to the bottom of the
  // page, see the main header below), BUT the footer's real height (which
  // changes constantly: a multi-line composer, an error banner, attachment
  // previews...) still needs to be measured to leave the right amount of
  // padding at the bottom of the message list, so the last message isn't
  // covered by the footer. Uses a ResizeObserver (not a fixed value)
  // because estimating a fixed number of px would let a taller footer
  // (when the composer wraps to multiple lines) cover part of the last
  // message.
  const footerRef = useRef<HTMLDivElement>(null);
  const [footerHeight, setFooterHeight] = useState(0);

  useLayoutEffect(() => {
    const el = footerRef.current;
    if (!el) return;

    const measure = () => setFooterHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isNewConversation]);

  const userName = user?.name || t("common.user");
  // Staff get their own greeting and suggestions, and "Xem chi tiết" cards
  // under answers about their data; they are never pointed to lawyers.
  const staffCopy =
    user?.role === "lawyer" || user?.role === "admin"
      ? STAFF_COPY[user.role]
      : null;
  const suggestedQuestions = staffCopy?.questions.map((key) => t(key));

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ONE-WAY sync from URL -> store, runs on mount and whenever the id in
  // the URL changes. Route /sessions/<id> applies that exact session
  // (including after a reload, since the store has been reset to null at
  // that point — read back from the URL instead of letting fetchSessions
  // guess). Route "/" (routeSessionId undefined) represents "new
  // conversation": only resets to null if it was previously pointing at a
  // REAL session (a positive id) — e.g. clicking Back from a chat to "/"
  // — so it doesn't wipe out a draft session just created by the "New
  // conversation" button (see navigateToSession + the handlers calling it
  // below).
  useEffect(() => {
    let cancelled = false;

    const applyId = (id: number) => {
      if (cancelled) return;
      if (useChatStore.getState().activeSessionId !== id) {
        selectSession(id);
      }
    };

    if (routeSessionId !== undefined) {
      // routeSessionId is a SLUG, not an id — prefer looking it up in the
      // already-loaded sidebar list first (instant, no network wait); on
      // a cache miss (opening the URL/bookmark/reload directly before
      // fetchSessions finishes, or an older session not yet lazy-loaded),
      // asks the BE through the by-slug endpoint. A slug that doesn't
      // exist/doesn't belong to this user -> silently ignored, keeping
      // the current state instead of crashing the whole page.
      const cached = useChatStore
        .getState()
        .chatHistory.find((chat) => chat.slug === routeSessionId);

      if (cached) {
        applyId(cached.id);
      } else {
        chatService
          .getSessionBySlug(routeSessionId)
          .then((session) => applyId(session.id))
          .catch(() => {});
      }
    } else {
      const current = useChatStore.getState().activeSessionId;
      if (current !== null && current > 0) {
        selectSession(null);
      }
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSessionId]);

  // No longer syncs the store -> URL direction via an effect (that was
  // tried before and caused an infinite loop: this effect changes the
  // URL -> the URL->store effect above reacts to it -> may set the store
  // again -> this effect runs again... the two effects kept "kicking"
  // each other). Instead, every place that ACTUALLY wants to change the
  // session (selecting a chat in the sidebar, sending the first message
  // that creates a real session, deleting the open session, clicking
  // "New conversation") calls router.push/replace itself right where the
  // action happens — see the handlers below. The URL -> store effect
  // above remains the ONLY place writing to the store based on the URL,
  // so there's no longer 2 effects fighting over deciding the URL/store.
  const navigateToSession = (id: number | null) => {
    if (isDetached) {
      // Same effect as a route change, minus the URL: the widget passes
      // sessionSlug back in as routeSessionId.
      const slug =
        id && id > 0
          ? useChatStore.getState().chatHistory.find((chat) => chat.id === id)
              ?.slug
          : undefined;
      setWidgetSessionSlug(slug);
      return;
    }
    if (!id || id <= 0) {
      if (pathname !== basePath) router.replace(basePath);
      return;
    }
    // A session that was just created/selected always already exists
    // (with its slug) in chatHistory at this point — every place that
    // calls navigateToSession runs AFTER the store has already written
    // that session into chatHistory (see sendMessage/handleSelectSession/
    // handleConfirmDelete). Falling back to `id` is only so nothing
    // breaks if some unforeseen case slips through — better to leak an id
    // than crash navigation.
    const slug = useChatStore
      .getState()
      .chatHistory.find((chat) => chat.id === id)?.slug;
    const target = `${basePath}/sessions/${slug ?? id}`;
    if (pathname !== target) router.replace(target);
  };

  // The full page tells the widget which conversation is open, so going
  // back to the home page continues it in the widget.
  useEffect(() => {
    if (!isDetached) setWidgetSessionSlug(routeSessionId);
  }, [isDetached, routeSessionId, setWidgetSessionSlug]);

  const handleExpandWidget = () => {
    if (onExpand) {
      onExpand();
      return;
    }
    closeWidget();
    router.push(
      routeSessionId ? `${basePath}/sessions/${routeSessionId}` : basePath,
    );
  };
  // Sends, then shows the session the message went to. The page changes
  // the URL once the answer is done (as it always has). The widget instead
  // follows the session the moment the store creates it: closing the
  // widget while the AI is still thinking unmounts this component, and
  // the reopened widget must come back to that conversation, not to a new
  // one. The store subscription outlives the unmount on purpose.
  const sendAndFollow = async (
    text: string,
    attachmentsToSend?: AttachmentPayload[],
  ) => {
    if (!isDetached) {
      await sendMessage(text, attachmentsToSend);
      navigateToSession(useChatStore.getState().activeSessionId);
      return;
    }
    const startedFrom = useChatStore.getState().activeSessionId;
    const unsubscribe = useChatStore.subscribe((state) => {
      const id = state.activeSessionId;
      if (id === null || id <= 0 || id === startedFrom) return;
      const slug = state.chatHistory.find((chat) => chat.id === id)?.slug;
      if (!slug) return;
      setWidgetSessionSlug(slug);
      unsubscribe();
    });
    try {
      await sendMessage(text, attachmentsToSend);
    } finally {
      unsubscribe();
    }
  };

  // A suggested question goes out as is, without touching the composer's
  // draft or attachments.
  const handleSuggestedQuestion = async (question: string) => {
    if (isGenerating) return;
    await sendAndFollow(question);
  };

  // A question asked from outside the widget (chat-widget-store's ask) —
  // declared after the URL -> store sync effect so it runs on the
  // new-conversation screen that effect has just switched to.
  useEffect(() => {
    if (!isWidget) return;
    const prompt = useChatWidgetStore.getState().takePendingPrompt();
    if (prompt) handleSuggestedQuestion(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // The right panel is shared between citation and attachment (2 mutually
  // exclusive states) — opening one must close the other, otherwise the
  // panel would briefly show a mix of the old title/content from the
  // previous type during the transition.
  const handleOpenCitation = (citation: Citation) => {
    setActiveAttachment(null);
    setActiveCitation(citation);
  };

  const handleOpenAttachment = (attachment: {
    objectKey: string;
    fileName: string;
    mimeType: string;
  }) => {
    setActiveCitation(null);
    setActiveCitationTitle(null);
    setActiveAttachment(attachment);
  };

  const handleNewConversation = () => {
    createNewSession();
    navigateToSession(null);
    // The widget's session list covers the chat, so get it out of the way.
    if (isWidget) setIsSidebarOpen(false);
  };

  const handleSelectSession = (id: number) => {
    selectSession(id);
    navigateToSession(id);
    if (isWidget) setIsSidebarOpen(false);
  };

  const togglePin = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    togglePinStore(id);
  };

  // Drops the dragged item RIGHT BEFORE targetChatId within `list` (list is
  // either pinnedChats or recentChats — only reorders within the same
  // pinned/unpinned group, dragging across groups isn't supported since
  // pinning/unpinning already has its own button).
  const handleDropBefore = (list: ChatHistoryItem[], targetChatId: number) => {
    if (draggedChatId === null || draggedChatId === targetChatId) return;

    const withoutDragged = list.filter((chat) => chat.id !== draggedChatId);
    const targetIndex = withoutDragged.findIndex(
      (chat) => chat.id === targetChatId,
    );
    if (targetIndex === -1) return;

    const prevId = withoutDragged[targetIndex - 1]?.id ?? null;
    reorderSession(draggedChatId, prevId, targetChatId);
    setDraggedChatId(null);
  };

  // Dropped into the empty space at the end of the list — moves it to the
  // last position of the group.
  const handleDropAtEnd = (list: ChatHistoryItem[]) => {
    if (draggedChatId === null) return;

    const withoutDragged = list.filter((chat) => chat.id !== draggedChatId);
    const lastId = withoutDragged[withoutDragged.length - 1]?.id ?? null;
    if (lastId === null) return;

    reorderSession(draggedChatId, lastId, null);
    setDraggedChatId(null);
  };

  const handleConfirmDeleteChat = async () => {
    if (!deletingChat) return;
    setIsDeletingChat(true);
    try {
      await deleteSession(deletingChat.id);
      navigateToSession(useChatStore.getState().activeSessionId);
      setDeletingChat(null);
    } finally {
      setIsDeletingChat(false);
    }
  };

  useLayoutEffect(() => {
    if (isLoadingOlderRef.current) return;

    messagesEndRef.current?.scrollIntoView({
      behavior: isInitialLoadRef.current ? "auto" : "smooth",
    });
    isInitialLoadRef.current = false;
  }, [messages]);

  useEffect(() => {
    if (!isGenerating) {
      textareaRef.current?.focus();
    }
  }, [isGenerating]);

  // Gemini-style composer layout: a single line keeps the icons +
  // textarea + send button all on ONE ROW; overflowing past one line
  // moves the toolbar DOWN to its own row below (see the composer JSX).
  const [isComposerMultiline, setIsComposerMultiline] = useState(false);
  // Mirrors isComposerMultiline but readable IMMEDIATELY inside the
  // callback below (no one-tick lag like state, since ResizeObserver can
  // fire multiple times in a row before React gets a chance to
  // re-render).
  const isComposerMultilineRef = useRef(false);
  // The textarea's width WHILE in single-line mode (narrower, leaving
  // room for the icons on the same row) — used as the width to measure
  // against for mirrorRef below.
  const singleLineWidthRef = useRef(0);
  // A hidden copy (visibility:hidden, position:absolute — takes no layout
  // space, never shown) of the textarea's content, ALWAYS measured at the
  // exact "single line" width (singleLineWidthRef), regardless of whether
  // the real textarea is currently wide or narrow. Must be kept separate
  // like this: measuring directly against the real textarea would mean
  // every wide/narrow relayout changes its width, and the recomputed wrap
  // line count could flip the result (one line at full width but two
  // lines at the narrow width) -> single-line/multi-line would keep
  // flip-flopping forever every time the layout changes, causing the page
  // to jitter up and down repeatedly right as it wraps to a second line.
  const composerMirrorRef = useRef<HTMLDivElement>(null);
  // Lets the same measuring function be called again from the
  // [inputValue] effect below — see the reason an extra call is needed
  // beyond the ResizeObserver right there.
  const measureComposerRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = textareaRef.current;
    const mirror = composerMirrorRef.current;
    if (!el || !mirror) return;

    const measure = () => {
      // Only updates the "single line" width while genuinely in
      // single-line mode (the textarea is narrow) — measuring while in
      // multi-line mode (the textarea is full width) would overwrite it
      // with the wrong value, breaking the stability described above.
      if (!isComposerMultilineRef.current) {
        const width = el.getBoundingClientRect().width;
        if (width > 0) singleLineWidthRef.current = width;
      }
      if (singleLineWidthRef.current <= 0) return;

      // Copies the RESOLVED font-size/line-height/padding of the real
      // textarea onto the mirror exactly as-is, instead of repeating the
      // Tailwind classes on the mirror — if the composer's font-size
      // class changes later (a different breakpoint) and the mirror is
      // forgotten, the computed "single line" height would drift out of
      // sync with the real height, making the composer be treated as
      // multi-line EVEN WHEN EMPTY. Reading directly from the computed
      // style avoids that risk of drifting out of sync.
      const style = window.getComputedStyle(el);
      mirror.style.fontSize = style.fontSize;
      mirror.style.fontFamily = style.fontFamily;
      mirror.style.fontWeight = style.fontWeight;
      mirror.style.letterSpacing = style.letterSpacing;
      mirror.style.lineHeight = style.lineHeight;
      mirror.style.paddingTop = style.paddingTop;
      mirror.style.paddingBottom = style.paddingBottom;
      mirror.style.paddingLeft = style.paddingLeft;
      mirror.style.paddingRight = style.paddingRight;
      mirror.style.boxSizing = style.boxSizing;
      mirror.style.width = `${singleLineWidthRef.current}px`;
      mirror.textContent = el.value.length > 0 ? el.value : "​";

      const lineHeight = parseFloat(style.lineHeight) || 0;
      const paddingY =
        parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const singleLineHeight = lineHeight + paddingY;
      // +1px tolerance for sub-pixel rounding differences between
      // browsers.
      const next = mirror.scrollHeight > singleLineHeight + 1;

      if (next !== isComposerMultilineRef.current) {
        isComposerMultilineRef.current = next;
        setIsComposerMultiline(next);
      }
    };

    measureComposerRef.current = measure;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // The ResizeObserver above alone is NOT ENOUGH while in multi-line mode:
  // the real textarea is full width at that point, so as the user deletes
  // characters one at a time (backspace/delete) — unlike Ctrl+A then
  // deleting in one go — its rendered height may have already dropped
  // back to exactly one line VERY EARLY (since being wide lets it fit
  // more characters per line) and then stays there for every subsequent
  // deletion, even down to empty — the ResizeObserver has nothing left to
  // report so it never calls measure() again, leaving isComposerMultiline
  // stuck at true even though the content is empty. Calling measure()
  // directly whenever inputValue changes removes the dependency on
  // whether the real textarea happens to resize itself.
  useEffect(() => {
    measureComposerRef.current();
  }, [inputValue]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    setShowScrollButton(scrollHeight - scrollTop - clientHeight > 100);

    if (
      scrollTop < 200 &&
      messagesCursor &&
      !isLoadingMoreMessages &&
      !isLoadingOlderRef.current
    ) {
      void handleLoadOlderMessages();
    }
  };

  // Prepends older messages to the list without making the screen jump:
  // measures scrollHeight before/after the DOM updates, then compensates
  // scrollTop by exactly the height that was just added above, so the
  // content currently being viewed stays put.
  const handleLoadOlderMessages = async () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const prevScrollHeight = container.scrollHeight;
    const prevScrollTop = container.scrollTop;
    isLoadingOlderRef.current = true;

    await loadOlderMessages();

    requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = prevScrollTop + (el.scrollHeight - prevScrollHeight);
      }
      isLoadingOlderRef.current = false;
    });
  };

  // The sidebar only APPENDS at the end (doesn't prepend like messages
  // do), so no scrollTop compensation is needed — scrolling near the
  // bottom loads the next page of older, unpinned sessions.
  const handleSessionListScroll = () => {
    const container = sessionListRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    if (
      scrollHeight - scrollTop - clientHeight < 150 &&
      sessionsCursor &&
      !isLoadingMoreSessions
    ) {
      void loadOlderSessions();
    }
  };

  const onSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    // Blocks sending while a file is still uploading/resolving (no
    // objectKey yet) or failed to upload (must wait for it to finish or
    // remove it first) — DIFFERENT from a content-reading error
    // (result.error), that file is still "ready" and can still be sent
    // normally (fail-soft, the AI service handles the unreadable part on
    // its own).
    if (!inputValue.trim() || isGenerating || hasBlockingAttachment) return;

    // If the mic is still open when the message is sent, turn it off too
    // — avoids an "orphaned" recording running in the background while
    // the AI is answering (whatever it recognizes at that point has
    // nowhere meaningful to go, the input has already been cleared right
    // below).
    if (isVoiceListening) stopVoiceInput();

    const textToSend = inputValue;
    // Sends ONLY the exact fields the backend's AttachmentDto declares
    // (see types/chat.ts::AttachmentPayload) — sending the raw `result`
    // (isImage/error, only used to show the chip) would get a 400 since
    // ValidationPipe has forbidNonWhitelisted enabled.
    const attachmentsToSend: AttachmentPayload[] = attachments
      .filter((a) => a.status === "ready" && a.result)
      .map((a) => {
        const { objectKey, fileName, mimeType, size, extractedText } =
          a.result!;
        return {
          objectKey,
          fileName,
          mimeType,
          size,
          extractedText: extractedText ?? undefined,
          // A dedicated blob URL for the just-sent message bubble — NOT
          // shared with the composer's attachmentPreviews since that array
          // gets revoked as soon as setAttachments(() => []) runs below.
          // chat-store.ts strips this field out before sending to the BE
          // (the BE doesn't know about this field).
          previewUrl: mimeType.startsWith("image/")
            ? URL.createObjectURL(a.file)
            : undefined,
        };
      });
    setInputValue("");
    setDraft(draftKey, "");
    setAttachments(() => []);
    setAttachmentLimitHit(false);
    setPasteNotice(null);
    await sendAndFollow(textToSend, attachmentsToSend);
  };

  const uploadOneAttachment = async (entry: ComposerAttachment) => {
    try {
      const result = await chatService.uploadAttachment(
        entry.file,
        entry.abortController?.signal,
      );
      setAttachments((prev) =>
        prev.map((a) =>
          a.localId === entry.localId ? { ...a, status: "ready", result } : a,
        ),
      );
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setAttachments((prev) =>
        prev.map((a) =>
          a.localId === entry.localId
            ? {
                ...a,
                status: "error",
                errorMessage:
                  getApiErrorMessage(err) ?? t("chat.attachmentUploadError"),
              }
            : a,
        ),
      );
    }
  };

  // Shared by both the file picker (handleAttachmentsSelected) and pasting
  // a long block of text (handleComposerPaste) — same room check against
  // MAX_ATTACHMENTS_PER_MESSAGE, same upload+resolve pipeline
  // (uploadOneAttachment), so a pasted-text file rides through commit ->
  // AI service exactly like any normally picked file, with no special
  // casing anywhere else (composer chip UI, onSubmit's attachmentsToSend
  // mapping, etc. all just see another ComposerAttachment).
  const addFilesAsAttachments = (files: File[], fromPaste = false) => {
    if (files.length === 0) return;

    const room = Math.max(MAX_ATTACHMENTS_PER_MESSAGE - attachments.length, 0);
    const accepted = files.slice(0, room);
    setAttachmentLimitHit(files.length > accepted.length);

    const newEntries: ComposerAttachment[] = accepted.map((file) => ({
      localId:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      file,
      status: "uploading",
      abortController: new AbortController(),
      fromPaste: fromPaste || undefined,
    }));

    setAttachments((prev) => [...prev, ...newEntries]);
    // Uploads+resolves IMMEDIATELY, without waiting for Send — see
    // AiService.resolveAttachment on the BE. Runs in parallel across
    // files (not awaited sequentially).
    newEntries.forEach((entry) => {
      void uploadOneAttachment(entry);
    });
  };

  const handleAttachmentsSelected = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    addFilesAsAttachments(Array.from(e.target.files ?? []));
    // Reset so selecting the exact same file/image again next time still
    // triggers onChange.
    e.target.value = "";
  };

  // Two kinds of paste become attachments here.
  //
  // Files on the clipboard — a screenshot, or a file copied in the file
  // manager — are attached as themselves; a screenshot arrives with no
  // name, so it gets one. Nothing else in the browser would have
  // happened for them, which is why this is worth intercepting.
  //
  // And a paste longer than PASTE_TO_ATTACHMENT_WORD_THRESHOLD is almost
  // always a whole document/contract, not something meant to be typed
  // inline — it becomes a .txt attachment instead of being dumped into
  // the textarea.
  const handleComposerPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
  ) => {
    const pastedFiles = Array.from(e.clipboardData.files);
    if (pastedFiles.length > 0) {
      e.preventDefault();
      addFilesAsAttachments(
        pastedFiles.map((file) =>
          file.name
            ? file
            : new File([file], `${t("chat.pastedImageName")}.png`, {
                type: file.type || "image/png",
              }),
        ),
      );
      return;
    }
    const text = e.clipboardData.getData("text/plain");
    if (!text || countWords(text) <= PASTE_TO_ATTACHMENT_WORD_THRESHOLD) {
      return;
    }

    e.preventDefault();
    const file = new File([text], `${t("chat.pastedTextFileName")}.txt`, {
      type: "text/plain",
    });
    addFilesAsAttachments([file], true);
  };

  // Puts a pasted-text attachment back into the textarea, where the cursor
  // was. The textarea keeps its MAX_INPUT_WORDS cap: what doesn't fit is
  // cut from the end of the pasted text (never from what the user typed),
  // and the cut can be undone while nothing else has been typed.
  const convertPasteToText = async (localId: string) => {
    const entry = attachments.find((a) => a.localId === localId);
    if (!entry) return;
    const pasted = await entry.file.text();
    const el = textareaRef.current;
    const start = el?.selectionStart ?? inputValue.length;
    const end = el?.selectionEnd ?? start;
    const before = inputValue.slice(0, start);
    const after = inputValue.slice(end);
    const room = MAX_INPUT_WORDS - countWords(before) - countWords(after);
    const kept = truncateToWordLimit(pasted.trim(), Math.max(room, 0));
    if (!kept) {
      setPasteNotice({ kind: "noRoom" });
      return;
    }
    const head = before && !/\s$/.test(before) ? `${before}\n` : before;
    const tail = after && !/^\s/.test(after) ? `\n${after}` : after;
    const value = head + kept + tail;
    setInputValue(value);
    setDraft(draftKey, value);
    removeAttachment(localId);
    const dropped = countWords(pasted) - countWords(kept);
    setPasteNotice(
      dropped > 0
        ? {
            kind: "trimmed",
            dropped,
            previousText: inputValue,
            file: entry.file,
          }
        : null,
    );
    requestAnimationFrame(() => {
      const box = textareaRef.current;
      if (!box) return;
      box.focus();
      const caret = head.length + kept.length;
      box.setSelectionRange(caret, caret);
    });
  };

  const undoPasteToText = () => {
    if (pasteNotice?.kind !== "trimmed") return;
    setInputValue(pasteNotice.previousText);
    setDraft(draftKey, pasteNotice.previousText);
    addFilesAsAttachments([pasteNotice.file], true);
    setPasteNotice(null);
  };

  const removeAttachment = (localId: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.localId === localId);
      if (target?.status === "uploading") target.abortController?.abort();
      return prev.filter((a) => a.localId !== localId);
    });
    setAttachmentLimitHit(false);
  };

  const retryAttachment = (localId: string) => {
    const entry = attachments.find((a) => a.localId === localId);
    if (!entry) return;
    const retried: ComposerAttachment = {
      ...entry,
      status: "uploading",
      errorMessage: undefined,
      abortController: new AbortController(),
    };
    setAttachments((prev) =>
      prev.map((a) => (a.localId === localId ? retried : a)),
    );
    void uploadOneAttachment(retried);
  };

  // The image preview needs a dedicated object URL per file — created
  // from the current attachments, and MUST be revoked when attachments
  // changes/unmounts to avoid a memory leak (an object URL keeps a
  // reference to the blob until explicitly revoked).
  const attachmentPreviews = useMemo(
    () =>
      attachments.map((attachment) => ({
        attachment,
        url: attachment.file.type.startsWith("image/")
          ? URL.createObjectURL(attachment.file)
          : null,
      })),
    [attachments],
  );

  useEffect(() => {
    return () => {
      attachmentPreviews.forEach(({ url }) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [attachmentPreviews]);

  const handleCopyMessage = async (id: string | number, content: string) => {
    try {
      // Strips the "[[n]]" citation marker (see CITATION_MARKER_RE, the
      // model inserts it inline right after a sentence/clause — rendered
      // on screen as a clickable number, see remarkCitationRefs) before
      // copying — the user copies the answer to use elsewhere and doesn't
      // need/understand these internal citation numbers.
      const textToCopy = content
        .replace(CITATION_MARKER_RE, "")
        .replace(/[ \t]{2,}/g, " ");
      await navigator.clipboard.writeText(textToCopy);
      setCopiedMessageId(id);
      setTimeout(() => {
        setCopiedMessageId((current) => (current === id ? null : current));
      }, 1500);
    } catch {
      // The Clipboard API may be blocked (insecure context, missing
      // permission) — ignored silently, not a serious error that needs
      // reporting to the user.
    }
  };

  // "download": opens the URL directly — the BE already forces
  // Content-Disposition "attachment" so the browser downloads it on its
  // own, nothing else needs handling on the FE. "view": embeds that URL
  // into Microsoft's Office Online viewer (see lib/office-viewer-url.ts),
  // opened in a new tab (there's no embedded viewer built into the app for
  // chat messages like the admin document view page has, so opening a new
  // tab is the most sensible option). The same URL from the BE works for
  // both — see ChatMessageExportService.getExportUrl.
  const handleExportMessage = async (
    messageId: string | number,
    mode: "download" | "view",
  ) => {
    if (!activeSessionId) return;

    // Opened right in the click: a window opened after the await below is
    // no longer part of the tap, and Safari (iPhone and Mac) blocks it as
    // a pop-up. It gets its address once the file is ready.
    const viewer = mode === "view" ? window.open("", "_blank") : null;
    if (viewer) viewer.opener = null;
    setExportError(null);
    setExportingMessageId(messageId);
    try {
      const url = await chatService.getMessageExportUrl(
        activeSessionId,
        messageId,
      );
      if (mode === "download") {
        // This tab, not a new one: the file comes back as an attachment,
        // so the page stays where it is, and there is no pop-up for a
        // browser to block.
        window.location.assign(url);
      } else {
        // "disposition=inline" tells the raw-file route (see
        // ChatMessageExportPublicController.getRawFile) to serve with
        // Content-Disposition: inline instead of its default "attachment"
        // — harmless to keep even after switching to Microsoft's viewer
        // (see buildOfficeViewerUrl), still correct for the "download"
        // branch above, which needs "attachment" to force-save with the
        // right file name.
        const viewUrl = `${url}${url.includes("?") ? "&" : "?"}disposition=inline`;
        const target = buildOfficeViewerUrl(viewUrl);
        if (viewer) viewer.location.href = target;
        else window.open(target, "_blank");
      }
    } catch (err) {
      viewer?.close();
      setExportError({
        messageId,
        message: getApiErrorMessage(err) || t("chat.exportFailed"),
      });
    } finally {
      setExportingMessageId((current) =>
        current === messageId ? null : current,
      );
    }
  };

  // The answer's tables as an .xlsx, one sheet each (only offered when the
  // answer has a table). Downloaded through the API like any blob.
  const handleExportExcel = async (messageId: string) => {
    if (!activeSessionId) return;
    setExportError(null);
    setExportingMessageId(messageId);
    try {
      const { blob, fileName } = await chatService.downloadMessageExcel(
        activeSessionId,
        messageId,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError({
        messageId,
        message: getApiErrorMessage(err) || t("excelExport.failed"),
      });
    } finally {
      setExportingMessageId((current) =>
        current === messageId ? null : current,
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  // Fuzzy search: diacritics are stripped from both sides, so typing
  // "luat" still matches "luật".
  const normalizedSearchQuery = stripDiacritics(
    debouncedSearchQuery.trim().toLowerCase(),
  );
  const filteredChatHistory = normalizedSearchQuery
    ? chatHistory.filter((chat) =>
        stripDiacritics(chat.title.toLowerCase()).includes(
          normalizedSearchQuery,
        ),
      )
    : chatHistory;
  const pinnedChats = filteredChatHistory.filter((chat) => chat.isPinned);
  const recentChats = filteredChatHistory.filter((chat) => !chat.isPinned);
  const hasNoSearchResults =
    normalizedSearchQuery.length > 0 &&
    pinnedChats.length === 0 &&
    recentChats.length === 0;
  const lastMessage = messages[messages.length - 1];
  // The answer bubble is created empty right from the start and filled in
  // gradually via SSE — only shows the spinner before the first token
  // arrives, avoiding a leftover spinner sitting below text that's
  // already streaming in.
  const isWaitingForFirstToken =
    isGenerating &&
    lastMessage?.role === "assistant" &&
    lastMessage.content === "";
  const avatarUrl = user?.avatarUrl;

  const errorBanner = error ? (
    <div className="mb-3 px-4 py-2.5 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
      <AlertCircle className="w-4 h-4" />
      <p>{error}</p>
    </div>
  ) : null;

  const disclaimer = (
    <p className="mt-2 text-center text-[11px] leading-snug text-muted-foreground sm:text-xs">
      {t("chat.disclaimer")}
    </p>
  );

  const composerWordCount = countWords(inputValue);

  const composer = (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-1.5 bg-muted border border-border rounded-3xl p-1.5 sm:p-2 focus-within:bg-background focus-within:border-foreground/20 transition-all shadow-sm"
    >
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2 pt-1">
          {attachmentPreviews.map(({ attachment, url }) => {
            const { localId, file, status, result, errorMessage } = attachment;
            // "ready" but result.error has a value = failed to read the
            // content (fail-soft, does NOT block sending) — different
            // from "error" = the upload itself outright failed (must
            // remove/retry).
            const contentWarning = status === "ready" ? result?.error : null;
            const hasWarning = status === "error" || Boolean(contentWarning);
            const accentClass =
              ATTACHMENT_TYPE_ACCENT[file.type] ?? DEFAULT_ATTACHMENT_ACCENT;
            return (
              <div
                key={localId}
                title={errorMessage ?? contentWarning ?? undefined}
                className={`group relative flex w-56 items-center gap-3 rounded-xl border px-3 py-2.5 pr-7 sm:w-64 ${
                  status === "error"
                    ? "border-destructive/30 bg-destructive/10"
                    : "border-border bg-card"
                }`}
              >
                {status === "uploading" ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </span>
                ) : url ? (
                  // next/image can't optimize a local blob: URL (it only
                  // exists client-side, not a static/remote asset) — using
                  // a plain <img> is the correct choice here, not an
                  // oversight.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={url}
                    alt={file.name}
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}
                  >
                    <FileText className="h-5 w-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {file.name}
                  </span>
                  {attachment.fromPaste && !hasWarning ? (
                    <button
                      type="button"
                      onClick={() => void convertPasteToText(localId)}
                      title={t("chat.pasteToTextHint").replace(
                        "{max}",
                        String(MAX_INPUT_WORDS),
                      )}
                      className="flex items-center gap-1 truncate text-xs font-medium text-primary hover:underline"
                    >
                      <TextCursorInput className="h-3 w-3 shrink-0" />
                      <span className="truncate">{t("chat.pasteToText")}</span>
                    </button>
                  ) : (
                    <span
                      className={`flex items-center gap-1 truncate text-xs ${
                        hasWarning ? "text-destructive" : "text-muted-foreground"
                      }`}
                    >
                      {hasWarning && (
                        <AlertCircle className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">
                        {hasWarning
                          ? errorMessage ?? contentWarning
                          : status === "uploading"
                            ? t("chat.attachmentUploading")
                            : t("chat.attachmentTypeDocument")}
                      </span>
                    </span>
                  )}
                </span>
                {status === "error" && (
                  <button
                    type="button"
                    onClick={() => retryAttachment(localId)}
                    aria-label={t("chat.retryAttachment")}
                    className="absolute right-7 top-2 rounded-full p-0.5 text-muted-foreground hover:text-foreground hover:bg-background"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeAttachment(localId)}
                  aria-label={t("chat.removeAttachment")}
                  className="absolute right-1.5 top-2 rounded-full p-0.5 text-muted-foreground hover:text-foreground hover:bg-background"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {attachmentLimitHit && (
        <p className="px-2 text-xs text-destructive">
          {t("chat.attachmentLimitHit").replace(
            "{max}",
            String(MAX_ATTACHMENTS_PER_MESSAGE),
          )}
        </p>
      )}

      {voiceError && (
        <p className="px-2 text-xs text-destructive">{voiceError}</p>
      )}

      {pasteNotice && (
        <p className="px-2 text-xs text-muted-foreground">
          {pasteNotice.kind === "noRoom"
            ? t("chat.pasteNoRoom").replace("{max}", String(MAX_INPUT_WORDS))
            : t("chat.pasteTrimmed")
                .replace("{count}", String(pasteNotice.dropped))
                .replace("{max}", String(MAX_INPUT_WORDS))}
          {pasteNotice.kind === "trimmed" && (
            <button
              type="button"
              onClick={undoPasteToText}
              className="ml-1 font-medium text-primary hover:underline"
            >
              {t("chat.pasteUndo")}
            </button>
          )}
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt"
        multiple
        className="hidden"
        onChange={handleAttachmentsSelected}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleAttachmentsSelected}
      />

      {/* Single line: icons + textarea + send button sit on one row (like
          Gemini). Overflowing past one line: `isComposerMultiline` turns
          on `flex-wrap` + `order-first basis-full` for the Textarea so it
          wraps to its own row, pushing the two button groups down to the
          row below (justify-between only applies to the ROW containing
          the two button groups, since flexbox computes justify-content
          per individually wrapped line). Keeps the DOM structure UNCHANGED
          (only the className differs) between the two states — splitting
          this into two separate JSX branches would unmount/remount the
          Textarea every time it switches between single-line <-> multi-line,
          losing focus/the cursor mid-typing. */}
      {/* Narrow frames (a phone, the widget) always take the two-row
          layout: beside the buttons the text box had room for a few
          letters of its placeholder. */}
      <div
        className={`flex items-center gap-1 sm:gap-2 ${
          isComposerMultiline || isWidget
            ? "flex-wrap justify-between"
            : "max-sm:flex-wrap max-sm:justify-between"
        }`}
      >
        <div className="flex items-center gap-0.5 sm:gap-1">
          {/* One button, two pickers (they accept different types): two
              icons side by side left the text box no room on a phone. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title={t("chat.attach")}
                  aria-label={t("chat.attach")}
                  className="rounded-full text-muted-foreground hover:text-foreground hover:bg-accent h-10 w-10"
                />
              }
            >
              <Paperclip className="w-5 h-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-52">
              <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                <FileText className="w-4 h-4" />
                {t("chat.attachFile")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => imageInputRef.current?.click()}>
                <ImageIcon className="w-4 h-4" />
                {t("chat.attachImage")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {thinkingLevelOptions.length > 0 &&
            (() => {
              const sortedByWords = [...thinkingLevelOptions].sort(
                (a, b) => a.targetWords - b.targetWords,
              );
              const selected =
                thinkingLevelOptions.find(
                  (o) => o.id === selectedThinkingLevelId,
                ) ?? thinkingLevelOptions[0];
              const SelectedIcon = iconForThinkingLevel(
                selected,
                sortedByWords,
              );
              const labelFor = (option: ThinkingLevelOption) =>
                locale === "en" ? option.labelEn : option.labelVi;

              return (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        title={t("chat.thinkingLevelLabel")}
                        className="rounded-full text-muted-foreground hover:text-foreground hover:bg-accent gap-1 h-10 px-2.5"
                      >
                        <SelectedIcon className="w-4 h-4" />
                        <span className="text-xs font-medium">
                          {labelFor(selected)}
                        </span>
                      </Button>
                    }
                  />
                  <DropdownMenuContent align="start" className="w-64">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>
                        {t("chat.thinkingLevelLabel")}
                      </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuRadioGroup
                      value={String(selected.id)}
                      onValueChange={(value) =>
                        setSelectedThinkingLevelId(Number(value))
                      }
                    >
                      {thinkingLevelOptions
                        .slice()
                        .sort((a, b) => a.sortOrder - b.sortOrder)
                        .map((option) => {
                          const Icon = iconForThinkingLevel(
                            option,
                            sortedByWords,
                          );
                          return (
                            <DropdownMenuRadioItem
                              key={option.id}
                              value={String(option.id)}
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <div className="flex flex-col items-start">
                                <span>{labelFor(option)}</span>
                                {option.isMostUsed && (
                                  <span className="text-[10px] font-medium leading-tight text-amber-600 dark:text-amber-400">
                                    {t("chat.thinkingLevelMostUsed")}
                                  </span>
                                )}
                              </div>
                            </DropdownMenuRadioItem>
                          );
                        })}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })()}
        </div>

        <Textarea
          ref={textareaRef}
          value={inputValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handleComposerPaste}
          autoFocus
          placeholder={t("chat.composerPlaceholder")}
          // text-base md:text-sm (matches the "md:" breakpoint the base
          // Textarea uses by default in ui/textarea.tsx, not "sm:") —
          // below 768px (every phone) this MUST be >=16px, otherwise
          // Safari on iOS auto-zooms the whole page when this field gets
          // focused, breaking the layout until the user manually pinches
          // back out. Previously used "text-sm sm:text-base" (14px below
          // 640px) which still triggered the zoom on phones; see further
          // explanation in the mirror-measuring effect below.
          className={`min-h-0 max-h-32 bg-transparent dark:bg-transparent disabled:bg-transparent dark:disabled:bg-transparent border-none focus-visible:ring-0 resize-none px-2 py-1.5 text-base md:text-sm text-foreground outline-none leading-relaxed shadow-none disabled:opacity-100 placeholder:truncate placeholder:overflow-hidden placeholder:whitespace-nowrap ${
            isComposerMultiline || isWidget
              ? "order-first basis-full"
              : "flex-1 min-w-0 max-sm:order-first max-sm:basis-full"
          }`}
          rows={1}
          disabled={isGenerating}
        />
        {/* A hidden copy used to measure wrapping stably at the "single
            line" width — see the explanation at composerMirrorRef.
            `absolute` takes it out of the flex layout (doesn't affect its
            siblings in the row), `invisible` keeps it from showing. Does
            NOT declare its own font-size/padding classes here — the
            effect above copies the computed style directly FROM the real
            Textarea, so they can never drift out of sync even if the
            Textarea's classes change later. */}
        <div
          ref={composerMirrorRef}
          aria-hidden="true"
          className="invisible absolute left-0 top-0 -z-10 whitespace-pre-wrap break-words"
        />

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleMicClick}
            disabled={isGenerating}
            title={
              isVoiceListening
                ? t("chat.voiceInputStop")
                : t("chat.voiceInputStart")
            }
            aria-label={
              isVoiceListening
                ? t("chat.voiceInputStop")
                : t("chat.voiceInputStart")
            }
            aria-pressed={isVoiceListening}
            className={`rounded-full h-10 w-10 transition-colors ${
              isVoiceListening
                ? "bg-destructive/10 text-destructive hover:bg-destructive/20 animate-pulse"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            <Mic className="w-5 h-5" />
          </Button>
          {isGenerating ? (
            <Button
              type="button"
              onClick={() => stopGenerating(activeSessionId ?? NEW_SESSION_KEY)}
              size="icon"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90 h-10 w-10 transition-colors"
            >
              <Square className="w-4 h-4 fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={!inputValue.trim() || hasBlockingAttachment}
              size="icon"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90 h-10 w-10 transition-colors disabled:bg-muted-foreground/20 disabled:text-muted-foreground disabled:opacity-100"
            >
              <Send className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Live word count against MAX_INPUT_WORDS — only shown once the
          user has actually started typing, tucked in the bottom-right
          corner of the composer box so it doesn't compete with the
          placeholder/icons for attention while empty. */}
      {inputValue.trim().length > 0 && (
        <div className="flex justify-end px-2">
          <span
            className={`text-[11px] tabular-nums ${
              composerWordCount >= MAX_INPUT_WORDS
                ? "text-destructive"
                : "text-muted-foreground"
            }`}
          >
            {composerWordCount}/{MAX_INPUT_WORDS}
          </span>
        </div>
      )}
    </form>
  );

  return (
    <div
      // In the widget the source viewer waits off to the right inside this
      // box (translated, not removed). "clip" rather than "hidden": a
      // hidden box can still be scrolled by the browser (focus,
      // scrollIntoView), which slid the whole chat sideways.
      className={`flex h-full bg-background font-sans text-foreground w-full relative ${isWidget ? "overflow-clip" : "overflow-hidden"}`}
    >
      {isSidebarOpen && (
        <div
          className={`absolute inset-0 z-20 bg-black/30 transition-opacity ${isWidget ? "" : "md:hidden"}`}
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* In the widget the list always overlays the chat (the phone
          behavior below md). Both overlay inside this frame, not the
          viewport, so on a phone the list opens under the site header
          instead of behind it. Styled like the messenger's thread column. */}
      <aside
        className={`${isWidget ? "absolute" : "absolute md:relative"} inset-y-0 left-0 z-30 flex flex-col bg-background border-r border-border transition-[width,transform] duration-300 ease-in-out overflow-hidden ${
          isSidebarOpen
            ? "w-72 translate-x-0"
            : isWidget
              ? "w-72 -translate-x-full"
              : "w-72 -translate-x-full md:w-0 md:translate-x-0 md:border-none"
        } flex-shrink-0`}
      >
        <div className="w-72 flex flex-col h-full">
          {/* The site header above already carries the brand, so the page
              names the column like the messenger does ("Tin nhắn"); the
              floating widget has no such header and keeps its own. */}
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            {isWidget ? (
              <button
                type="button"
                onClick={handleNewConversation}
                title={t("chat.newConversation")}
                className="flex items-center gap-3 rounded-lg -m-1 p-1 transition-colors hover:bg-accent"
              >
                <BrandMark />
                <span className="font-bold text-lg text-foreground">
                  LegalMateVN AI
                </span>
              </button>
            ) : (
              <h2 className="text-lg font-semibold text-foreground">
                {t("site.navAssistant")}
              </h2>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:bg-muted"
              onClick={() => setIsSidebarOpen(false)}
              title={t("chat.closeSidebar")}
              aria-label={t("chat.closeSidebar")}
            >
              {isWidget ? (
                <X className="w-5 h-5" />
              ) : (
                <PanelLeftClose className="w-5 h-5" />
              )}
            </Button>
          </div>

          <div className="px-3 pb-2">
            <Button
              onClick={handleNewConversation}
              variant="outline"
              className="w-full justify-start h-10"
            >
              <SquarePen className="w-4 h-4 mr-1 text-muted-foreground" />
              {t("chat.newConversation")}
            </Button>
          </div>

          <div className="px-3 pb-3">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("chat.searchPlaceholder")}
                className="pl-8"
              />
            </div>
          </div>

          <div
            ref={sessionListRef}
            onScroll={handleSessionListScroll}
            className="flex-1 overflow-y-auto px-3 space-y-4 custom-scrollbar pb-2"
          >
            {pinnedChats.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground px-3 py-1 uppercase tracking-wider flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5" />
                  {t("chat.pinnedSection")}
                </p>
                {pinnedChats.map((chat) => (
                  <ChatListItem
                    key={chat.id}
                    chat={chat}
                    isActive={activeSessionId === chat.id}
                    isPinned
                    isGenerating={!!generatingSessionIds[chat.id]}
                    isDragging={draggedChatId === chat.id}
                    showDropIndicatorAbove={
                      dropIndicatorKey === `pinned-${chat.id}`
                    }
                    onSelect={() => handleSelectSession(chat.id)}
                    onTogglePin={(e) => togglePin(chat.id, e)}
                    onRename={(title) => renameSession(chat.id, title)}
                    onRequestDelete={() => setDeletingChat(chat)}
                    onDragStart={() => setDraggedChatId(chat.id)}
                    onDragEnd={() => {
                      setDraggedChatId(null);
                      setDropIndicatorKey(null);
                    }}
                    onDragOverSelf={() =>
                      setDropIndicatorKey(`pinned-${chat.id}`)
                    }
                    onDropBefore={() => handleDropBefore(pinnedChats, chat.id)}
                  />
                ))}
                {draggedChatId !== null &&
                  pinnedChats.some((chat) => chat.id === draggedChatId) && (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropIndicatorKey("pinned-end");
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropAtEnd(pinnedChats);
                      }}
                      className="py-1"
                    >
                      {dropIndicatorKey === "pinned-end" && (
                        <div className="h-0.5 mx-3 rounded-full bg-red-500" />
                      )}
                    </div>
                  )}
              </div>
            )}

            {recentChats.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground px-3 py-1 uppercase tracking-wider mt-2">
                  {t("chat.recentSection")}
                </p>
                {recentChats.map((chat) => (
                  <ChatListItem
                    key={chat.id}
                    chat={chat}
                    isActive={activeSessionId === chat.id}
                    isPinned={false}
                    isGenerating={!!generatingSessionIds[chat.id]}
                    isDragging={draggedChatId === chat.id}
                    showDropIndicatorAbove={
                      dropIndicatorKey === `recent-${chat.id}`
                    }
                    onSelect={() => handleSelectSession(chat.id)}
                    onTogglePin={(e) => togglePin(chat.id, e)}
                    onRename={(title) => renameSession(chat.id, title)}
                    onRequestDelete={() => setDeletingChat(chat)}
                    onDragStart={() => setDraggedChatId(chat.id)}
                    onDragEnd={() => {
                      setDraggedChatId(null);
                      setDropIndicatorKey(null);
                    }}
                    onDragOverSelf={() =>
                      setDropIndicatorKey(`recent-${chat.id}`)
                    }
                    onDropBefore={() => handleDropBefore(recentChats, chat.id)}
                  />
                ))}
                {draggedChatId !== null &&
                  recentChats.some((chat) => chat.id === draggedChatId) && (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropIndicatorKey("recent-end");
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropAtEnd(recentChats);
                      }}
                      className="py-1"
                    >
                      {dropIndicatorKey === "recent-end" && (
                        <div className="h-0.5 mx-3 rounded-full bg-red-500" />
                      )}
                    </div>
                  )}
              </div>
            )}

            {hasNoSearchResults && (
              <p className="text-sm text-muted-foreground text-center px-3 py-6">
                {t("chat.noSearchResults")}
              </p>
            )}
          </div>

        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-full relative bg-background">
        {/* On the page: only what the closed column would have offered
            (open it, start a new conversation), ChatGPT-style, and nothing
            at all on a wide screen while the column is open. The column
            icon also keeps it apart from the site header's ☰ menu on a
            phone. The widget keeps its title bar. */}
        <header
          style={{ width: `calc(100% - ${scrollbarWidth}px)` }}
          className={`bg-background/90 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center gap-1 z-10 absolute top-0 ${
            variant === "page" && isSidebarOpen ? "md:hidden" : ""
          }`}
        >
          {isWidget ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2 text-muted-foreground hover:bg-muted rounded-lg h-10 w-10"
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                title={
                  isSidebarOpen ? t("chat.closeSidebar") : t("chat.openSidebar")
                }
              >
                <Menu className="w-6 h-6" />
              </Button>
              <button
                type="button"
                onClick={handleNewConversation}
                title={t("chat.newConversation")}
                className="font-bold text-foreground text-lg flex items-center gap-2 rounded-lg"
              >
                <BrandMark tile={false} size={26} />
                LegalMateVN AI
              </button>
            </>
          ) : (
            // The overlay keeps its header for the close button; these two
            // are in the open column already, as on the page.
            <div
              className={`flex items-center gap-1 ${isSidebarOpen ? "md:hidden" : ""}`}
            >
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2 text-muted-foreground hover:bg-muted rounded-lg h-10 w-10"
                onClick={() => setIsSidebarOpen(true)}
                title={t("chat.openSidebar")}
                aria-label={t("chat.openSidebar")}
              >
                <PanelLeftOpen className="w-5 h-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:bg-muted rounded-lg h-10 w-10"
                onClick={handleNewConversation}
                title={t("chat.newConversation")}
                aria-label={t("chat.newConversation")}
              >
                <SquarePen className="w-5 h-5" />
              </Button>
            </div>
          )}
          {variant === "overlay" && (
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto text-muted-foreground hover:bg-muted rounded-lg h-10 w-10"
              onClick={collapseOverlay}
              title={t("staffAssistant.closeOverlay")}
              aria-label={t("staffAssistant.closeOverlay")}
            >
              <X className="w-5 h-5" />
            </Button>
          )}
          {isWidget && (
            <div className="ml-auto flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:bg-muted rounded-lg h-9 w-9"
                onClick={handleExpandWidget}
                title={t("chatWidget.expand")}
                aria-label={t("chatWidget.expand")}
              >
                <Maximize2 className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:bg-muted rounded-lg h-9 w-9"
                onClick={closeWidget}
                title={t("chatWidget.close")}
                aria-label={t("chatWidget.close")}
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          )}
        </header>

        {isNewConversation && isWidget ? (
          // A chat-widget style start: the assistant greets first with a few
          // sample questions, and the composer sits at the bottom where it
          // will stay once the conversation starts (the page's centered
          // layout looks lost in a small panel).
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-4 pt-20 pb-4 space-y-4">
              <div className="flex gap-3">
                <BrandMark className="rounded-full" />
                <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-sm leading-relaxed text-foreground">
                  {interpolate(
                    t(staffCopy?.welcome ?? "chatWidget.welcome"),
                    { name: userName },
                  )}
                </div>
              </div>
              <SuggestedQuestions
                questions={suggestedQuestions}
                className="pl-11"
                title={t("chatWidget.suggestions")}
                disabled={isGenerating}
                onPick={handleSuggestedQuestion}
              />
            </div>
            <div className="px-4 pt-2 pb-3">
              {errorBanner}
              {composer}
              {disclaimer}
            </div>
          </div>
        ) : isNewConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 overflow-y-auto">
            <div className="w-full max-w-3xl mx-auto text-center mb-6">
              <h1 className="text-2xl sm:text-3xl font-semibold text-foreground mb-2">
                {t("chat.greeting")}, {userName}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {t(staffCopy?.subtitle ?? "chat.welcomeSubtitle")}
              </p>
            </div>

            <div className="w-full max-w-3xl mx-auto">
              {errorBanner}
              {composer}
              {disclaimer}
              <SuggestedQuestions
                questions={suggestedQuestions}
                className="mt-6"
                columns={2}
                title={t("chatWidget.suggestions")}
                disabled={isGenerating}
                onPick={handleSuggestedQuestion}
              />
            </div>
          </div>
        ) : (
          <>
            <main
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto overflow-x-hidden"
            >
              <div
                className="w-full max-w-3xl mx-auto space-y-6 p-4 sm:p-6 pt-20 md:pt-20"
                style={{ paddingBottom: footerHeight }}
              >
                {isLoadingMoreMessages && (
                  <div className="flex justify-center py-2">
                    <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
                  </div>
                )}
                {messages.map((msg, idx) => {
                  const imageAttachments =
                    msg.attachments?.filter((a) =>
                      a.mimeType.startsWith("image/"),
                    ) ?? [];
                  const fileAttachments =
                    msg.attachments?.filter(
                      (a) => !a.mimeType.startsWith("image/"),
                    ) ?? [];

                  return msg.role === "user" ? (
                    <div
                      key={msg.id}
                      className="flex gap-3 sm:gap-4 flex-row-reverse"
                    >
                      {/* The same picture or initial the site header shows. */}
                      <Avatar className="size-8 shrink-0">
                        {avatarUrl && (
                          <AvatarImage src={avatarUrl} alt={userName} />
                        )}
                        <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">
                          {userName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>

                      <div className="flex flex-col items-end gap-2 max-w-[85%] sm:max-w-[80%]">
                        {imageAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 justify-end">
                            {imageAttachments.map((attachment, aIdx) => (
                              <SentImageAttachment
                                key={`${attachment.objectKey}-${aIdx}`}
                                objectKey={attachment.objectKey}
                                fileName={attachment.fileName}
                                previewUrl={attachment.previewUrl}
                                onOpen={(url, fileName) =>
                                  setLightboxImage({ url, fileName })
                                }
                              />
                            ))}
                          </div>
                        )}

                        {/* Stands SEPARATE from the colored bubble (like
                            the image above), no longer nested inside it —
                            a white/neutral ChatGPT-style card nested inside
                            the colored bubble would clash with the color
                            scheme, standing separate makes it stand out and
                            is easier to click to view. */}
                        {fileAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 justify-end">
                            {fileAttachments.map((attachment, aIdx) => (
                              <SentFileAttachment
                                key={`${attachment.objectKey}-${aIdx}`}
                                fileName={attachment.fileName}
                                mimeType={attachment.mimeType}
                                onOpen={() =>
                                  handleOpenAttachment({
                                    objectKey: attachment.objectKey,
                                    fileName: attachment.fileName,
                                    mimeType: attachment.mimeType,
                                  })
                                }
                              />
                            ))}
                          </div>
                        )}

                        <div className="px-4 sm:px-5 py-3 rounded-2xl bg-primary text-primary-foreground rounded-tr-sm dark:bg-red-700">
                          <p className="whitespace-pre-wrap leading-relaxed break-words [word-break:break-word] sm:text-base text-sm text-left">
                            {msg.content}
                          </p>
                          <span className="text-[10px] sm:text-xs mt-2 block text-primary-foreground/80 text-right">
                            {msg.timestamp}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // The AI's answer is shown as plain text, no bubble/avatar
                    // (following the style of modern AI chats like Claude).
                    // Renders markdown since the AI's answer includes bullet
                    // points (*), bold text, etc.
                    <div key={msg.id} className="group pr-2 sm:pr-8">
                      {msg.isStatusPlaceholder ? (
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                          {/* Keyed by the text: each new status (the AI's
                          thought headings while it thinks) fades in. */}
                          <span
                            key={msg.content}
                            className="text-xs sm:text-sm text-muted-foreground font-medium duration-300 animate-in fade-in"
                          >
                            {msg.content}
                          </span>
                        </div>
                      ) : msg.status === "error" ? (
                        // The backend's "AI unavailable" reply: looks like
                        // a failure, not like an answer.
                        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                          <AlertCircle className="mt-0.5 size-4 shrink-0" />
                          <span>{msg.content}</span>
                        </div>
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={[
                            remarkGfm,
                            remarkBreaks,
                            remarkCitationRefs,
                            remarkHtmlBreaks,
                          ]}
                          components={buildAnswerMarkdownComponents(
                            new Map(
                              (msg.citations ?? []).map(
                                (c) => [c.index, c] as const,
                              ),
                            ),
                            buildCitationDisplayNumbers(msg.citations ?? []),
                            handleOpenCitation,
                          )}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      )}
                      {/* Like the mobile app: while the answer is still
                          being written, a progress line under it. */}
                      {isGenerating &&
                        idx === messages.length - 1 &&
                        !msg.isStatusPlaceholder &&
                        msg.status !== "error" &&
                        msg.content.trim() && (
                          <div className="mt-2 flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />
                            <span className="text-xs sm:text-sm text-muted-foreground font-medium">
                              {t("chat.answering")}
                            </span>
                          </div>
                        )}
                      {msg.citations && msg.citations.length > 0 && (
                        <AnswerSources
                          citations={msg.citations}
                          language={msg.language}
                          onOpenCitation={handleOpenCitation}
                        />
                      )}
                      {/* Cards that send a client to other lawyers' public
                          pages: staff are never told to find a lawyer, and
                          the public site isn't theirs (lib/portal.ts). */}
                      {msg.status === "no_context" && !staffCopy && (
                        <LawyerSuggestions practiceArea={msg.practiceArea} />
                      )}
                      {msg.status === "lawyer_info" && msg.bookingDraft && (
                        <BookingDraftCard draft={msg.bookingDraft} />
                      )}
                      {msg.status === "lawyer_info" &&
                      !staffCopy &&
                      msg.lawyers?.length ? (
                        <AnswerLawyers slugs={msg.lawyers} />
                      ) : null}
                      {msg.status === "staff_data" && msg.links?.length ? (
                        <AnswerLinks links={msg.links} />
                      ) : null}
                      {msg.content.trim() && (
                        <div
                          className={`mt-1.5 flex items-center gap-1 transition-opacity ${
                            msg.status === "error"
                              ? ""
                              : "sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100"
                          }`}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title={t("chat.copy")}
                            className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent"
                            onClick={() =>
                              handleCopyMessage(msg.id, msg.content)
                            }
                          >
                            {copiedMessageId === msg.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          {activeSessionId &&
                            msg.status !== "error" &&
                            canRateMessage(msg.id) && (
                              <AnswerFeedback
                                sessionId={activeSessionId}
                                messageId={msg.id as string}
                                feedback={msg.feedback}
                              />
                            )}
                          {idx === messages.length - 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title={t("chat.retry")}
                              disabled={isGenerating}
                              className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent"
                              onClick={() => {
                                const question = messages[idx - 1]?.content;
                                if (question) sendMessage(question);
                              }}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  title={t("chat.moreOptions")}
                                  className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent"
                                />
                              }
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start">
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger
                                  disabled={exportingMessageId === msg.id}
                                >
                                  {exportingMessageId === msg.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <FileOutput className="w-4 h-4" />
                                  )}
                                  {t("chat.exportToDocument")}
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleExportMessage(msg.id, "download")
                                    }
                                  >
                                    <Download className="w-4 h-4 text-blue-600" />
                                    {t("chat.exportDownload")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleExportMessage(msg.id, "view")
                                    }
                                  >
                                    <ExternalLink className="w-4 h-4 text-blue-600" />
                                    {t("chat.exportViewOffice")}
                                  </DropdownMenuItem>
                                  {canRateMessage(msg.id) &&
                                    hasMarkdownTable(msg.content) && (
                                      <DropdownMenuItem
                                        data-testid="answer-excel-export"
                                        onClick={() =>
                                          handleExportExcel(msg.id as string)
                                        }
                                      >
                                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                                        {t("chat.exportExcel")}
                                      </DropdownMenuItem>
                                    )}
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                      {exportError?.messageId === msg.id && (
                        <p
                          role="alert"
                          data-testid="chat-export-error"
                          className="mt-1 text-xs text-destructive"
                        >
                          {exportError.message}
                        </p>
                      )}
                    </div>
                  );
                })}

                {isWaitingForFirstToken && (
                  <div className="flex items-center gap-2 pr-2 sm:pr-8">
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 text-primary animate-spin" />
                    <span className="text-xs sm:text-sm text-muted-foreground font-medium">
                      {t("chat.aiThinking")}
                    </span>
                  </div>
                )}
                <div ref={messagesEndRef} className="h-1" />
              </div>
            </main>

            {showScrollButton && (
              <Button
                size="icon"
                onClick={() =>
                  messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
                }
                className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-background border border-border text-muted-foreground hover:bg-muted rounded-full shadow-lg transition-all z-20 flex items-center justify-center h-10 w-10"
              >
                <ChevronDown className="w-5 h-5" />
              </Button>
            )}

            {/* absolute (not a regular flex sibling, and NOT sticky inside
                main) — always sits exactly at the bottom of the column no
                matter how tall or short main is (sticky only "sticks to
                the bottom" when there's enough content to scroll, a short
                conversation would leave it floating in the middle of the
                page). main is still always exactly as tall as the rest of
                the column (no longer loses space to the footer), so its
                real vertical scrollbar still runs all the way down to the
                bottom of the page; the div wrapped inside main leaves the
                exact padding-bottom matching the measured footer height
                (footerHeight) so it doesn't get covered. */}
            <footer
              ref={footerRef}
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background to-transparent pt-2 pb-4 px-4 sm:px-6 w-full"
            >
              <div className="w-full max-w-3xl mx-auto relative">
                {errorBanner}
                {composer}
                {disclaimer}
              </div>
            </footer>
          </>
        )}
      </div>

      <AlertDialog
        open={!!deletingChat}
        onOpenChange={(open) => !open && setDeletingChat(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("chat.deleteDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("chat.deleteDialogConfirmPrefix")}{" "}
              <strong>{deletingChat?.title}</strong>
              {t("chat.deleteDialogConfirmSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDeleteChat}
              disabled={isDeletingChat}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeletingChat && (
                <Loader2 className="mr-2 w-4 h-4 animate-spin" />
              )}
              {t("chat.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!lightboxImage}
        onOpenChange={(open) => !open && setLightboxImage(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-[92vw] sm:max-w-3xl border-none bg-transparent p-0 ring-0"
        >
          {/* A custom-built close button (replacing the default
              showCloseButton) — a dark background + white icon so it's
              always clearly visible whether the underlying image is light
              or dark, floating clearly outside the image's corner so
              someone who doesn't know to click outside can still close it. */}
          <DialogClose
            aria-label={t("chat.closeImagePreview")}
            className="absolute -top-3 -right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background shadow-md hover:opacity-90"
          >
            <X className="w-4 h-4" />
          </DialogClose>
          {lightboxImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lightboxImage.url}
              alt={lightboxImage.fileName}
              className="max-h-[85vh] w-full rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* The panel for viewing a citation source / a file attachment —
          SHARES the same panel for both (activeCitation and
          activeAttachment, mutually exclusive — see handleOpenAttachment
          and the places calling setActiveCitation). 2 behaviors depending
          on screen width:
          - From sm (≥640px) up: ACTUALLY PUSHES the layout (the chat panel
            shrinks to make room), a regular sibling in the main layout's
            flex row (like the <aside> sidebar on the left), no portal/dim
            overlay used. Opens/closes via a width transition (w-0 <->
            w-150/w-180).
          - Below sm (phones): NOT enough room to meaningfully split the
            screen, so it switches entirely to full-screen (fixed
            inset-0), sliding in via a transform instead of width — the
            element always sits outside the normal flex-row (fixed), so it
            no longer competes for width with the chat panel (the cause of
            broken layout when tried on narrow screens). */}
      <div
        style={
          { "--citation-panel-w": `${citationPanelWidth}px` } as React.CSSProperties
        }
        // The widget always uses the phone behavior, covering the panel
        // (absolute, not fixed — it stays inside the widget).
        className={`${isWidget ? "absolute" : "fixed"} inset-y-0 right-0 z-40 h-full w-full shrink-0 transform overflow-hidden border-border bg-background shadow-xl transition-transform duration-300 ease-in-out ${
          activeCitation || activeAttachment ? "translate-x-0" : "translate-x-full"
        } ${
          isWidget
            ? ""
            : `sm:static sm:z-auto sm:translate-x-0 sm:shadow-none ${
                isResizingCitationPanel
                  ? ""
                  : "sm:transition-[width] sm:duration-300 sm:ease-in-out"
              } ${
                activeCitation || activeAttachment
                  ? "sm:w-(--citation-panel-w) sm:border-l"
                  : "sm:w-0"
              }`
        }`}
      >
        <div
          className={`relative flex h-full w-full flex-col ${isWidget ? "" : "sm:w-(--citation-panel-w)"}`}
        >
          {/* The resize handle — only meaningful from sm up (below sm the
              panel takes the whole screen, nothing to "resize wider").
              The clickable area is wider than the visible bar (a w-1 bar
              inside a w-4 hit area) so it's easy to grab with the mouse
              without needing pixel-precise aim. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("chat.resizeCitationPanel")}
            onMouseDown={handleCitationPanelResizeStart}
            className={`absolute inset-y-0 left-0 z-10 hidden w-4 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center ${isWidget ? "" : "sm:flex"}`}
          >
            <div className="h-full w-1 bg-transparent transition-colors hover:bg-primary/30 active:bg-primary/50" />
          </div>
          <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
            <span className="truncate text-sm font-medium text-foreground">
              {activeAttachment?.fileName ||
                activeCitationTitle ||
                t("chat.citationFallback")}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setActiveCitation(null);
                setActiveCitationTitle(null);
                setActiveAttachment(null);
              }}
            >
              <X className="size-4" />
            </Button>
          </div>
          {/* scrollbar-gutter: stable — ALWAYS reserves space for the
              vertical scrollbar even when the content doesn't overflow yet
              (no real scrollbar needed yet). Without this line,
              PdfCitationViewer measures the available width WHILE the
              panel is still empty/loading (no scrollbar yet), then once
              enough content is painted the vertical scrollbar appears
              RIGHT AFTER — the real width at that point shrinks by exactly
              the scrollbar's width, triggering the ResizeObserver to
              re-render a second time at the new size RIGHT IN THE MIDDLE
              of the scroll-to-citation animation still running,
              fighting over the final scroll position (causing
              over-scrolling). */}
          <div className="flex-1 overflow-y-auto scrollbar-gutter-stable">
            {activeCitation?.document_id && (
              <div className="px-4 py-4">
                <DocumentCitationViewer
                  documentId={activeCitation.document_id}
                  hints={citationHints(activeCitation)}
                  onTitleChange={setActiveCitationTitle}
                />
              </div>
            )}
            {activeAttachment && (
              <div className="px-4 py-4">
                <ChatAttachmentViewer
                  objectKey={activeAttachment.objectKey}
                  fileName={activeAttachment.fileName}
                  mimeType={activeAttachment.mimeType}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
