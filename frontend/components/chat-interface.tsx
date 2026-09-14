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
  ChevronsUpDown,
  Copy,
  Download,
  Edit,
  ExternalLink,
  FileOutput,
  FileText,
  Gauge,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MoreHorizontal,
  Paperclip,
  Pin,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Send,
  Square,
  Trash2,
  User,
  X,
  Zap,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

import { ChatAttachmentViewer } from "@/components/chat-attachment-viewer";
import { DocumentCitationViewer } from "@/components/document-citation-viewer";
import { HeaderMenu } from "@/components/header-menu";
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
  DropdownMenuItem,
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
import { getApiErrorMessage } from "@/lib/api-error";
import type { CitationHints } from "@/lib/document-viewer/citation-match";
import { translate } from "@/lib/i18n/translations";
import { stripDiacritics } from "@/lib/utils";
import * as chatService from "@/services/chat.service";
import { useAuthStore } from "@/store/auth-store";
import { NEW_SESSION_KEY, useChatStore } from "@/store/chat-store";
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

// Bề rộng panel xem nguồn (px) — mặc định khớp "sm:w-150" cũ (150 * 4px),
// kéo được trong khoảng [MIN, MAX], luôn chừa lại ít nhất MIN_CHAT_AREA_WIDTH
// cho khung chat bên trái để không bị bóp còn quá hẹp.
const DEFAULT_CITATION_PANEL_WIDTH = 600;
const MIN_CITATION_PANEL_WIDTH = 360;
const MAX_CITATION_PANEL_WIDTH = 960;
const MIN_CHAT_AREA_WIDTH = 360;
const CITATION_PANEL_WIDTH_STORAGE_KEY = "legalai:citation-panel-width";

// Tham chiếu CỐ ĐỊNH cho trường hợp session chưa có message nào — nếu dùng
// `?? []` ngay trong selector, mỗi lần store re-render sẽ tạo 1 mảng rỗng
// MỚI, useSyncExternalStore/React coi là "state đổi" vô hạn -> "Maximum
// update depth exceeded" (React error #185).
const EMPTY_MESSAGES: Message[] = [];

// Khớp MAX_ATTACHMENTS_PER_MESSAGE bên BE
// (backend/src/modules/chat-messages/dto/create-message.dto.ts) — chặn sớm
// ở FE để người dùng thấy phản hồi ngay, BE vẫn tự validate lại (không tin
// tưởng riêng phía client).
const MAX_ATTACHMENTS_PER_MESSAGE = 5;

// Số lượng/tên các mức là admin CRUD được (không còn cố định low/medium/
// high) — không thể gán icon theo key cụ thể như trước. Thay vào đó xếp các
// mức theo targetWords (thấp -> cao, xem ThinkingLevelOption — maxOutputTokens
// không còn dùng được để xếp hạng vì nhiều mức có thể chia sẻ cùng 1 trần an
// toàn, chỉ khác số từ mục tiêu) rồi trải đều icon: mức thấp nhất luôn Zap,
// cao nhất luôn BrainCircuit, các mức giữa dùng Gauge — vẫn đúng trực giác
// "nhanh -> sâu" dù admin thêm bao nhiêu mức.
function iconForThinkingLevel(
  option: ThinkingLevelOption,
  sortedByWords: ThinkingLevelOption[],
): typeof Zap {
  const index = sortedByWords.findIndex((o) => o.id === option.id);
  if (index <= 0) return Zap;
  if (index === sortedByWords.length - 1) return BrainCircuit;
  return Gauge;
}

// Chữ "Nguồn"/"Source" đứng trước citation phải theo ngôn ngữ CÂU TRẢ LỜI
// (msg.language, do AI service phát hiện) chứ không phải ngôn ngữ giao diện
// đang chọn — 2 cái có thể lệch nhau (vd giao diện tiếng Việt nhưng người
// dùng hỏi bằng tiếng Anh thì câu trả lời và trích dẫn cũng phải tiếng Anh).
// App chỉ hỗ trợ dịch UI sang "vi"/"en" nên quy về đúng 2 nhóm này: coi mọi
// ngôn ngữ không phải tiếng Việt là "en" thay vì cố dịch chữ này sang từng
// ngôn ngữ AI có thể trả lời.
function localeForAnswerLanguage(language?: string | null): "vi" | "en" {
  return language?.toLowerCase().startsWith("vietnamese") ? "vi" : "en";
}

// Tính gợi ý (Điều/Khoản/Điểm, hoặc đoạn trích) để DocumentCitationViewer tự
// tìm & cuộn tới đúng chỗ trong tài liệu nguồn — cùng logic trước đây dùng để
// build query string cho link mở tab mới, giờ dùng trực tiếp làm props cho
// panel mở ngay trong chat (xem Sheet ở cuối component ChatInterface).
function citationHints(citation: Citation): CitationHints {
  return {
    article: citation.article,
    clause: citation.clause,
    point: citation.point,
    // content: dùng làm mỏ neo phân biệt đúng vị trí "Điều N" khi nhãn này
    // lặp lại nhiều chỗ trong văn bản (xem findBestArticleMatch bên
    // citation-match.ts) — truyền luôn kể cả khi có article, không chỉ dùng
    // riêng cho nhánh q (điều kiện cũ chỉ áp dụng khi KHÔNG có article).
    content: citation.content,
    q:
      !citation.article && citation.content
        ? citation.content.slice(0, 200)
        : null,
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
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2"
    >
      {children}
    </a>
  ),
  // Bảng markdown (cú pháp GFM, cần remarkGfm mới parse được — thiếu plugin
  // này thì "| a | b |" chỉ hiện thô dạng text, không thành bảng thật) —
  // bọc trong div overflow-x-auto vì bảng nhiều cột dễ tràn ngang trên
  // màn hình nhỏ, khung chat không tự cuộn ngang được nếu không bọc riêng.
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

// Cú pháp bảng GFM không cho xuống dòng thật trong 1 ô — model tự chèn thẻ
// HTML "<br>" để xuống dòng trong ô (thấy thật trong câu trả lời), nhưng
// react-markdown mặc định KHÔNG parse HTML thô trong text (an toàn, chống
// XSS từ nội dung model tự sinh) nên nó hiện nguyên văn "<br>" ra màn hình.
//
// TỪNG thay bằng "\n" NGAY TRÊN CHUỖI THÔ trước khi parse — nhưng làm vậy
// phá cú pháp bảng: mỗi dòng bảng GFM PHẢI nằm trên đúng 1 dòng vật lý, nên
// "\n" chèn giữa 1 ô làm remark-gfm dừng parse bảng ngay tại đó, phần còn
// lại (kể cả các dòng "|...|" sau đó) rơi xuống thành đoạn văn thường, hiện
// nguyên dấu "|" ra màn hình (bug quan sát được ở bảng so sánh Điều 1/Điều 2).
//
// Sửa đúng: giữ nguyên "<br>" trong chuỗi thô cho remark-gfm parse bảng bình
// thường (dòng vẫn 1 dòng vật lý), rồi xử lý SAU khi đã có mdast tree —
// remarkHtmlBreaks bên dưới đổi các "<br>" thành node "break" (mdast chuẩn,
// tự render thành <br/> thật), hoạt động đúng cả trong lẫn ngoài ô bảng vì
// duyệt trực tiếp trên tree, không đụng tới chuỗi markdown thô nữa.
//
// Test thật bằng unified+remark-parse+remark-gfm (script tạm, không commit)
// cho thấy 1 "<br>" đứng riêng (không dính chữ khác) được remark-gfm parse
// thành mdast node type "html" (value nguyên văn "<br>"), KHÔNG phải node
// "text" chứa chuỗi "<br>" — khác giả định ban đầu, nên phải check cả 2 loại
// node dưới đây, không chỉ "text".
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

// Tách marker "[[n]]" model chèn ngay tại chỗ trích dẫn (xem rule #3 trong
// GENERATION_SYSTEM_PROMPT bên AI service) ra khỏi text node thường, thay
// bằng 1 mdast node riêng — dùng data.hName/hProperties để mdast-util-to-hast
// (chạy ngầm bên trong react-markdown) biến nó thành 1 custom element
// <citation-ref citationindex="n">, map tới component riêng qua `components`
// bên dưới. KHÔNG dùng cú pháp link "[n](citation:n)" như thử ban đầu vì
// react-markdown tự sanitize href qua urlTransform, loại bỏ mọi scheme lạ
// (chỉ giữ http/https/mailto/tel) — "citation:" bị rỗng hoá, bấm vào
// <a href=""> chỉ nhảy lại đúng trang hiện tại thay vì mở tài liệu.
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
        // hast/property-information hạ thường mọi tên thuộc tính không nhận
        // diện được -> đặt sẵn tên thường (citationindex), tránh lệch case
        // giữa lúc đọc props ở component bên dưới.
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

// Remark plugin (viết tay, không cần thêm dependency unist-util-visit) —
// duyệt đệ quy mdast tree, tách text node có marker "[[n]]" thành nhiều node
// nhỏ hơn xen kẽ text thường/citationRef.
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

// Remark plugin tương tự remarkCitationRefs ở trên — đổi "<br>" (node "html"
// đứng riêng, hoặc lẫn trong text — xem isHtmlBreakNode/splitHtmlBreaks)
// thành node "break" chuẩn của mdast. Chạy trên mdast tree SAU khi remark-gfm
// đã parse bảng xong nên không ảnh hưởng cú pháp bảng.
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

// citation.index là thứ hạng tìm kiếm nội bộ của AI service cho lượt hỏi
// NÀY (vd 4, 5 — vì còn nhiều tài liệu khác được truy hồi nhưng model không
// trích dẫn), không phải số thứ tự cố định — đúng về logic nhưng nhìn trên
// giao diện gây khó hiểu (badge đầu tiên hiện "4" thay vì "1"). Đánh số lại
// CHỈ để hiển thị, theo đúng thứ tự citations xuất hiện trong mảng của tin
// nhắn — không đổi citation.index thật (vẫn cần để khớp marker "[[n]]" model
// chèn inline với đúng citation).
function buildCitationDisplayNumbers(
  citations: Citation[],
): Map<number, number> {
  return new Map(citations.map((c, i) => [c.index, i + 1] as const));
}

// markdownComponents dùng chung cho mọi tin nhắn, nhưng riêng "citation-ref"
// cần biết citations của ĐÚNG tin nhắn đang render để khớp marker -> citation,
// nên phải build lại theo từng message thay vì dùng thẳng object tĩnh ở trên.
function buildAnswerMarkdownComponents(
  citationsByIndex: Map<number, Citation>,
  displayNumberByIndex: Map<number, number>,
  onOpenCitation: (citation: Citation) => void,
): typeof markdownComponents & Record<string, React.ElementType> {
  return {
    ...markdownComponents,
    "citation-ref": ({ citationindex }: { citationindex?: number }) => {
      if (citationindex === undefined) return null;

      // Khi đang stream, chunk text tới trước sự kiện "citations" (xem
      // AskService.ask_stream) nên citationsByIndex có thể rỗng lúc marker
      // vừa xuất hiện — hiện số tĩnh không bấm được, tự chuyển sang bấm được
      // ngay khi citations về tới ở lần render kế tiếp.
      const citation = citationsByIndex.get(citationindex);
      const displayNumber = displayNumberByIndex.get(citationindex) ?? citationindex;
      const badgeClassName =
        "ml-1 inline-flex h-4 min-w-4 -translate-y-[1px] items-center justify-center rounded-full px-1 align-middle text-[10px] font-semibold leading-none no-underline transition-colors";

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

// Danh sách nguồn cuối câu trả lời — mặc định thu gọn thành 1 nút đếm số
// nguồn, bấm mới xổ ra list đầy đủ (thay vì luôn hiện cả list như trước, dễ
// rối khi câu trả lời trích nhiều nguồn). Marker inline ở trên mới là cách
// chính để mở nhanh 1 nguồn cụ thể; list này chỉ để xem lại toàn bộ nguồn.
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

            // Không lặp lại "Nguồn:" trước mỗi dòng nữa — nút thu gọn phía
            // trên đã nói rõ đây là danh sách nguồn ("Nguồn (n)"), lặp lại
            // tiền tố ở từng dòng vừa dư thừa vừa gây layout xấu: nhãn dài
            // (chunk_level=point luôn dài do gộp cả article+article_title)
            // hay bị đẩy hẳn xuống dòng dưới, để lại "Nguồn:" trơ trọi 1
            // mình phía trên — xem góp ý người dùng.
            //
            // Số thứ tự (cIdx + 1) khớp đúng với badge trích dẫn inline
            // trong câu trả lời (xem buildCitationDisplayNumbers — cùng thứ
            // tự xuất hiện trong mảng citations này), để người dùng đối
            // chiếu 2 chỗ dễ dàng thay vì chỉ có list không đánh số.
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

// Ảnh đính kèm, hiện TÁCH RIÊNG khỏi bong bóng màu của user message (xem nơi
// dùng bên dưới) — không object-cover (cắt ảnh) mà object-contain trong 1 ô
// vuông cố định, hiện TRỌN ảnh, phần dư trong ô lấp bằng nền mờ. Bấm vào ảnh
// mở lightbox to hơn giữa màn hình (qua onOpen, xem lightboxImage ở
// ChatInterface). `previewUrl` (blob cục bộ) chỉ có ngay lúc vừa gửi (xem
// onSubmit) — với message load lại từ lịch sử BE (không có previewUrl), tự
// fetch presigned URL qua endpoint view-url. Fetch lỗi (vd file đã bị dọn
// khỏi Minio) thì lặng lẽ rơi về chip tên file, không chặn cả bong bóng message.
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
    // Không ép khung vuông cố định nữa — width/height để tự nhiên theo ảnh
    // gốc (chỉ chặn trần bằng max-w/max-h), ảnh ngang thì rộng+thấp, ảnh dọc
    // thì hẹp+cao, giống kiểu ChatGPT hiện ảnh đính kèm.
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

// Màu icon theo mimeType — chỉ để phân biệt trực quan (PDF đỏ, còn lại xanh
// dương, giống quy ước phổ biến của các app file/office), KHÔNG đổi nhãn phụ
// bên dưới tên file (luôn "Document"/"Tài liệu" chung, giống thẻ đính kèm của
// ChatGPT — xem SentFileAttachment).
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

// Thẻ file (PDF/DOC/TXT...) đính kèm trong tin nhắn ĐÃ GỬI — đứng riêng
// (không lồng trong bong bóng đỏ, xem nơi gọi), phong cách thẻ trắng/nền
// trung tính + icon vuông màu kiểu ChatGPT thay vì chip nhỏ nhét chữ. Bấm vào
// mở panel xem file bên phải (onOpen, xem handleOpenAttachment trong
// ChatInterface) — panel đó (ChatAttachmentViewer) mới là nơi resolve
// presigned URL + tự render theo mimeType, ở đây chỉ cần biết mở panel.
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
  // Session đang có 1 lượt trả lời chạy ngầm (có thể KHÔNG phải session
  // đang xem) — hiện dot nhấp nháy để biết AI vẫn đang xử lý ở đó.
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
  // SLUG phiên chat lấy từ route /sessions/[slug] (không phải id — xem
  // ChatSession.slug bên BE, tránh lộ id tăng dần lên URL) — undefined khi
  // đang ở route "/" (chưa chọn/đang ở màn hình cuộc trò chuyện mới). Tên
  // biến giữ nguyên "routeSessionId" để đỡ phải đổi lại toàn bộ chú thích
  // bên dưới nói về nó — chỗ nào cần ID THẬT phải tự resolve qua
  // resolvedRouteSessionId, không dùng thẳng giá trị này.
  routeSessionId?: string;
}

export default function ChatInterface({ routeSessionId }: ChatInterfaceProps) {
  const messages = useChatStore(
    (state) =>
      state.messagesBySession[state.activeSessionId ?? NEW_SESSION_KEY] ??
      EMPTY_MESSAGES,
  );
  // "Đang sinh câu trả lời" CHO ĐÚNG SESSION ĐANG XEM — không dùng
  // state.isLoading (giờ chỉ còn nghĩa "đang fetch lịch sử" bên trong
  // selectSession), vì đó là field global từng bị đè khi chuyển session
  // giữa lúc AI đang trả lời (xem ghi chú ở chat-store.ts).
  const isGenerating = useChatStore(
    (state) =>
      !!state.generatingSessionIds[state.activeSessionId ?? NEW_SESSION_KEY],
  );
  // Cho dot nhấp nháy ở sidebar — session nào đang chạy ngầm (không phải
  // session đang xem).
  const generatingSessionIds = useChatStore(
    (state) => state.generatingSessionIds,
  );
  const error = useChatStore((state) => state.error);
  const chatHistory = useChatStore((state) => state.chatHistory);
  const activeSessionId = useChatStore((state) => state.activeSessionId);
  // Chưa chọn session thật (mới mở app) hoặc đang ở phiên nháp chưa gửi tin
  // nào — hiện màn hình chào kiểu claude.ai/new, ô nhập nằm giữa. Ngay khi
  // gửi tin đầu tiên, activeSessionId đổi thành id thật -> tự quay về layout
  // thường (input dưới đáy, tin nhắn cuộn ở trên). Khai báo sớm vì vài effect
  // phía dưới (đo scrollbar) cần dùng tới trước điểm nó từng được định nghĩa.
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

  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { t, locale } = useTranslation();

  useEffect(() => {
    fetchThinkingLevelOptions();
  }, [fetchThinkingLevelOptions]);

  // Key ổn định cho 1 session/phiên nháp — dùng chung với store.drafts để ô
  // nhập chưa gửi sống sót qua việc chuyển session (xem ghi chú ở
  // chat-store.ts::drafts, route "/" và "/sessions/[id]" là 2 page.tsx khác
  // nhau nên Next.js unmount hẳn component này mỗi lần chuyển qua lại).
  // Ưu tiên routeSessionId (có ngay từ URL, không phải chờ effect đồng bộ)
  // cho session thật; "new" khi chưa từng chọn session nào (activeSessionId
  // vẫn null, trước cả khi tạo phiên nháp đầu tiên).
  //
  // Trên route "/" (routeSessionId undefined), CỐ TÌNH bỏ qua
  // activeSessionId nếu nó đang là 1 id THẬT (dương) — effect đồng bộ URL ở
  // dưới (dòng ~758) LUÔN reset id dương về null khi đang ở "/", nhưng việc
  // đó chạy TRONG 1 effect (sau khi commit), không phải trước khi component
  // này render lần đầu/render lại. Có 2 tình huống id dương "rơi rớt" lại
  // trên "/" trước khi effect đó kịp chạy: (1) NGAY LÚC BẤM chọn 1 session
  // khác — handleSelectSession() gọi selectSession() cập nhật
  // activeSessionId TRƯỚC KHI router.replace() hoàn tất, nên instance CŨ
  // (vẫn đang mounted trên "/") thấy activeSessionId đổi trong khi
  // routeSessionId vẫn chưa đổi; (2) instance MỚI mount lại "/" sau khi rời
  // khỏi 1 session thật — lần render đầu tiên đọc activeSessionId cũ (chưa
  // kịp reset) trước khi effect chạy. Nếu không chặn, draftKey sẽ nhảy sang
  // đúng id đó rồi nhảy lại "new" ngay sau — đủ để trục trặc: 2 render đó
  // làm effect resync (dòng ~627) đọc nhầm draft rỗng của session kia rồi
  // ghi đè mất draft thật đang có ở "new" (đã xảy ra thật, bắt được lúc
  // test). Vì effect URL->store LUÔN xoá id dương khỏi "/" ngay sau đó, 1 id
  // dương xuất hiện lúc đang ở "/" không bao giờ là trạng thái hợp lệ để
  // khoá draft theo — coi như chưa từng có, dùng thẳng "new".
  const draftKeyActiveSessionId =
    activeSessionId !== null && activeSessionId > 0 ? null : activeSessionId;
  // routeSessionId giờ là SLUG, nhưng drafts/draftAttachments ở store vẫn
  // khoá theo id THẬT dạng chuỗi (xem deleteSession bên chat-store.ts:
  // `state.drafts[String(id)]`) — đổi lại đúng id ở đây bằng cache
  // chatHistory đã tải (luôn sẵn có khi điều hướng trong SPA, xem
  // navigateToSession). Cache miss (mở thẳng URL, chưa fetchSessions xong)
  // thì tạm dùng thẳng slug làm key — không có draft cũ nào khớp key này nên
  // vô hại, và effect đồng bộ URL bên dưới sẽ tự chọn đúng session ngay khi
  // resolve xong.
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
  // Đồng bộ lại khi draftKey đổi TRONG LÚC component vẫn đang mount (phòng
  // trường hợp Next.js tái dùng cùng 1 instance giữa 2 route "/sessions/[id]"
  // khác id thay vì unmount hẳn) — case unmount hẳn đã tự đúng nhờ lazy
  // initializer ở trên, effect này chỉ xử lý thêm case không unmount.
  useEffect(() => {
    setInputValue(useChatStore.getState().drafts[draftKey] ?? "");
    setAttachments(useChatStore.getState().draftAttachments[draftKey] ?? []);
    // Con trỏ mặc định nhảy về đầu văn bản khi React set lại `value` bằng
    // code (khác lúc gõ tay, trình duyệt tự giữ đúng vị trí) — đợi 1
    // animation frame để DOM textarea cập nhật xong giá trị mới rồi mới đẩy
    // con trỏ về cuối, để người dùng gõ tiếp ngay không cần bấm chuột lại.
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const handleInputChange = (value: string) => {
    setInputValue(value);
    setDraft(draftKey, value);
  };

  // Upload + resolve (đọc/OCR) NGAY LÚC chọn file (không đợi Send) — xem
  // handleAttachmentsSelected. `attachments` giờ theo dõi trạng thái từng
  // file (uploading/ready/error), không còn là File[] thô. Khởi tạo lazy từ
  // draftAttachments để sống sót qua remount (giống inputValue ở trên).
  const [attachments, setAttachments] = useState<ComposerAttachment[]>(
    () => useChatStore.getState().draftAttachments[draftKey] ?? [],
  );
  // Đồng bộ NGƯỢC LẠI (local -> store) mỗi khi `attachments` đổi — tách
  // riêng thành effect thay vì gọi setDraftAttachments ngay trong callback
  // updater của setAttachments (từng làm vậy, gây lỗi React thật: "Cannot
  // update a component while rendering a different component", vì callback
  // đó chạy ngay trong pha render lúc React xử lý state update, gọi thêm 1
  // setState khác — dù là store ngoài — từ đó bị coi là "setState giữa lúc
  // đang render"). Effect luôn chạy SAU khi commit xong, an toàn.
  useEffect(() => {
    setDraftAttachments(draftKey, attachments);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachments, draftKey]);
  const hasBlockingAttachment = attachments.some(
    (a) => a.status === "uploading" || a.status === "error",
  );
  // Hiện cảnh báo ngắn khi chọn vượt quá giới hạn — tự tắt ở lần thao tác kế
  // tiếp (thêm/bớt file), không cần timer riêng.
  const [attachmentLimitHit, setAttachmentLimitHit] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Nhập bằng giọng nói qua Web Speech API có sẵn của trình duyệt (Chrome:
  // webkitSpeechRecognition — KHÔNG cần gọi API/thư viện ngoài nào, nhận
  // diện chạy thẳng trên máy người dùng qua trình duyệt). Safari/Firefox
  // chưa hỗ trợ đầy đủ nên luôn kiểm tra tồn tại trước khi dùng, coi như 1
  // tính năng "có thì dùng" chứ không bắt buộc.
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  // Phần text đã "chốt" (kể cả nội dung gõ tay từ trước khi bấm mic) — kết
  // quả tạm (chưa isFinal) của lượt nhận diện hiện tại được NỐI THÊM vào đây
  // mỗi lần render lại ô nhập, KHÔNG ghi đè, để không mất chữ đã có sẵn.
  const voiceBaseTextRef = useRef<string>("");

  const stopVoiceInput = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    // Gỡ handler TRƯỚC khi dừng — stop() không huỷ ngay lập tức, trình
    // duyệt còn xử lý nốt đoạn âm thanh đang đệm rồi bắn thêm onresult/onend
    // sau đó (bất đồng bộ). Không gỡ thì kết quả trễ này vẫn đổ vào ô nhập
    // qua handleInputChange — kể cả khi ô đã bị xoá trắng để gửi tin ngay
    // sau khi bấm dừng (đúng bug đã gặp: gửi xong chữ vẫn còn nguyên trong
    // ô, do 1 lượt onresult trễ ghi đè lại ngay sau setInputValue("")).
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognitionRef.current = null;
    setIsVoiceListening(false);

    try {
      recognition.stop();
    } catch (err) {
      // Instance có thể đã ở trạng thái hỏng/không hợp lệ — state phía trên
      // đã được dọn xong nên không ảnh hưởng gì, chỉ log lại để biết.
      console.error("SpeechRecognition stop failed", err);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognitionCtor =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceError(t("chat.voiceInputUnsupported"));
      return;
    }

    // Phòng trường hợp bấm bật lại trong khi phiên TRƯỚC còn chưa kịp dọn
    // dẹp xong (Chrome đôi khi mất 1 nhịp giữa lúc gọi stop() và lúc thật sự
    // giải phóng phiên ghi âm cũ) — start() một instance MỚI lúc này dễ ném
    // "already started"/InvalidStateError. Chủ động abort() nốt instance cũ
    // trước, không đợi onend của nó nữa.
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Đã ở trạng thái hỏng sẵn thì thôi, bỏ qua.
      }
      recognitionRef.current = null;
    }

    setVoiceError(null);
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = locale === "vi" ? "vi-VN" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    voiceBaseTextRef.current = inputValue ? `${inputValue.trimEnd()} ` : "";

    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      if (finalTranscript) {
        voiceBaseTextRef.current += `${finalTranscript} `;
      }
      handleInputChange(
        `${voiceBaseTextRef.current}${interimTranscript}`.trimEnd(),
      );
    };

    // "no-speech" (im lặng quá lâu) xảy ra thường xuyên, tự nhiên khi người
    // dùng ngừng nói giữa chừng để suy nghĩ — KHÔNG coi là lỗi để báo cho
    // người dùng, chỉ cần để onend (luôn chạy ngay sau onerror theo spec) tự
    // đưa nút mic về trạng thái nghỉ.
    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      setVoiceError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? t("chat.voiceInputPermissionDenied")
          : t("chat.voiceInputError"),
      );
    };

    // So sánh identity với chính instance đã tạo ở lượt gọi NÀY trước khi
    // dọn state — nếu người dùng bấm bật lại rất nhanh, sự kiện onend của
    // instance CŨ (đã bị thay bằng instance mới ở recognitionRef.current)
    // có thể tới trễ và ghi đè nhầm lên trạng thái của phiên MỚI đang chạy.
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsVoiceListening(false);
      }
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsVoiceListening(true);
    } catch (err) {
      console.error("SpeechRecognition start failed", err);
      recognitionRef.current = null;
      setIsVoiceListening(false);
      setVoiceError(t("chat.voiceInputError"));
    }
  };

  const handleMicClick = () => {
    if (isVoiceListening) {
      stopVoiceInput();
    } else {
      startVoiceInput();
    }
  };

  // Dừng ghi âm nếu component unmount giữa chừng (chuyển session/route) —
  // recognition.onend tự set isVoiceListening = false trong trường hợp bình
  // thường, nhưng effect này đảm bảo micro thật sự tắt (không chỉ là state)
  // khi rời trang.
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Component đang unmount, không còn ai đọc state nữa — bỏ qua.
      }
    };
  }, []);
  const [copiedMessageId, setCopiedMessageId] = useState<
    string | number | null
  >(null);
  // Đang chờ BE convert câu trả lời sang .docx (LibreOffice mất vài giây) —
  // xem handleExportMessage, dùng để hiện spinner/disable đúng item đang bấm.
  const [exportingMessageId, setExportingMessageId] = useState<
    string | number | null
  >(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const debouncedSearchQuery = useDebouncedValue(
    searchQuery,
    SEARCH_DEBOUNCE_MS,
  );
  const [showScrollButton, setShowScrollButton] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(
    () => typeof window === "undefined" || window.innerWidth >= 768,
  );
  const [deletingChat, setDeletingChat] = useState<ChatHistoryItem | null>(
    null,
  );
  const [isDeletingChat, setIsDeletingChat] = useState<boolean>(false);
  // Hộp thoại xác nhận trước khi đăng xuất — tránh bấm nhầm "Đăng xuất" ngay
  // trong menu thả xuống (cạnh "Hồ sơ cá nhân") mà mất luôn phiên đang dùng.
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  // Citation đang mở trong panel nguồn (trượt từ phải, đẩy layout — xem
  // JSX cuối component) — null khi panel đang đóng. Title tài liệu tách
  // riêng vì chỉ biết được sau khi DocumentCitationViewer fetch xong (xem
  // onTitleChange).
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [activeCitationTitle, setActiveCitationTitle] = useState<string | null>(
    null,
  );
  // File đính kèm (KHÔNG phải ảnh — ảnh có lightbox riêng, xem lightboxImage)
  // đang xem trong panel bên phải — dùng CHUNG panel trượt với activeCitation
  // ở trên (2 state loại trừ nhau: mở cái này thì đóng cái kia, xem
  // handleOpenAttachment/JSX panel cuối component), không mở tab mới nữa.
  const [activeAttachment, setActiveAttachment] = useState<{
    objectKey: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  // Ảnh đính kèm đang xem to (bấm vào thumbnail trong SentImageAttachment) —
  // null khi lightbox đang đóng, xem <Dialog> cuối component.
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  // Bề rộng panel xem nguồn (chỉ áp dụng từ sm trở lên — xem
  // handleCitationPanelResizeStart), nhớ lại giữa các lần mở nhờ localStorage
  // để không phải kéo lại mỗi lần. Khởi tạo lazy giống isSidebarOpen ở trên.
  const [citationPanelWidth, setCitationPanelWidth] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_CITATION_PANEL_WIDTH;
    const stored = Number(
      window.localStorage.getItem(CITATION_PANEL_WIDTH_STORAGE_KEY),
    );
    return Number.isFinite(stored) && stored >= MIN_CITATION_PANEL_WIDTH
      ? stored
      : DEFAULT_CITATION_PANEL_WIDTH;
  });
  // Tắt transition-width trong lúc đang kéo — nếu không, panel sẽ "đuổi
  // theo" chuột với độ trễ 300ms (transition vốn để dùng cho animation
  // đóng/mở) thay vì bám sát ngay theo từng pixel kéo.
  const [isResizingCitationPanel, setIsResizingCitationPanel] =
    useState(false);

  // Kéo cạnh trái panel để đổi bề rộng — kéo sang trái (clientX giảm) phải
  // LÀM RỘNG panel ra (nó nằm bên phải màn hình) nên delta lấy startX trừ
  // clientX hiện tại, không phải ngược lại. Đăng ký listener thẳng lên
  // window (không qua React state) vì mousemove bắn liên tục lúc kéo, tránh
  // re-render cả cây component ngoài phần cần cập nhật.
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
        // localStorage có thể bị chặn (chế độ ẩn danh...) — bỏ qua, chỉ mất
        // khả năng nhớ bề rộng lần sau, không ảnh hưởng lần kéo hiện tại.
      }
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // Panel là 1 div thường (không dùng Dialog/Sheet) nên không tự có phím Esc
  // để đóng như trước — thêm lại cho quen tay, chỉ khi panel đang mở (citation
  // hoặc attachment, dùng chung 1 panel — xem activeAttachment ở trên).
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
  // "pinned-<id>" / "recent-<id>": vạch đỏ hiện NGAY TRÊN item đó.
  // "pinned-end" / "recent-end": vạch đỏ hiện ở cuối danh sách nhóm đó.
  const [dropIndicatorKey, setDropIndicatorKey] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  const sessionListRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // true trong lúc đang chèn tin nhắn cũ vào đầu danh sách (lazy load) — chặn
  // effect auto-scroll-xuống-cuối bên dưới nhảy lộn xộn vì `messages` đổi.
  const isLoadingOlderRef = useRef(false);
  // true ở lần `messages` đổi đầu tiên sau khi mở/chuyển session (kể cả lần
  // load đầu khi mount trang) — lần đó phải nhảy THẲNG xuống cuối (behavior
  // "auto"), không animate "smooth", vì đang load nguyên 1 trang tin nhắn nên
  // scrollIntoView(smooth) dễ bị ngắt giữa chừng do layout còn đang settle,
  // gây cảm giác dừng lại ở giữa màn hình thay vì tới đáy.
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    isInitialLoadRef.current = true;
  }, [activeSessionId]);

  // Tên tab trình duyệt theo đúng tiêu đề cuộc trò chuyện đang mở (giống
  // Gemini/ChatGPT) — không phải tên cố định "Legal AI Chatbot" ở
  // app/layout.tsx (đó chỉ còn là fallback lúc chưa mở session nào, vd trang
  // "Cuộc trò chuyện mới"). Cập nhật lại mỗi khi activeSessionId đổi (chuyển
  // session) LẪN mỗi khi title của session đang mở tự đổi (tên đang gõ dần
  // từng chữ từ event title_chunk/title_done — xem chat-store.ts), nên phụ
  // thuộc cả `chatHistory` chứ không chỉ activeSessionId. Xem
  // hooks/use-document-title.ts để biết vì sao cần MutationObserver thay vì
  // chỉ gán document.title 1 lần.
  const activeSessionTitle = chatHistory.find(
    (chat) => chat.id === activeSessionId,
  )?.title;
  useDocumentTitle(activeSessionTitle || "Legal AI Chatbot");

  // Độ rộng scrollbar thật của trình duyệt/OS hiện tại (khác nhau tuỳ máy,
  // và bằng 0 khi nội dung chưa đủ dài để cuộn) — đo trực tiếp thay vì đoán
  // 1 số cố định, để header chừa đúng khoảng này ra, không đè lên scrollbar.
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

  // Composer/footer giờ nằm ĐÈ (absolute, bottom-0) lên đáy main thay vì là 1
  // flex sibling chiếm chỗ riêng — để main luôn cao đúng bằng hết phần còn
  // lại của cột (thanh cuộn dọc thật của nó kéo dài hết xuống đáy trang, xem
  // header main bên dưới), NHƯNG vẫn phải đo chiều cao footer thật (đổi liên
  // tục: composer nhiều dòng, banner lỗi, preview đính kèm...) để chừa đúng
  // khoảng đệm dưới cùng danh sách tin nhắn, tránh tin nhắn cuối bị footer đè
  // lên. Dùng ResizeObserver (không phải giá trị cố định) vì nếu chỉ ước
  // lượng 1 số px, footer cao hơn lúc composer xuống nhiều dòng sẽ che mất 1
  // phần tin nhắn cuối.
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

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đồng bộ MỘT CHIỀU từ URL -> store, chạy khi mount và mỗi khi id trên URL
  // đổi. Route /sessions/<id> thì áp dụng đúng session đó (kể cả sau reload,
  // vì lúc này store đã bị reset về null — đọc lại từ URL thay vì để
  // fetchSessions tự đoán). Route "/" (routeSessionId undefined) đại diện
  // "cuộc trò chuyện mới": chỉ reset về null nếu trước đó đang trỏ vào 1
  // session THẬT (id dương) — ví dụ bấm Back từ 1 chat về lại "/" — để không
  // xoá mất phiên nháp vừa tạo bởi nút "Cuộc trò chuyện mới" (xem
  // navigateToSession + các handler gọi nó bên dưới).
  useEffect(() => {
    let cancelled = false;

    const applyId = (id: number) => {
      if (cancelled) return;
      if (useChatStore.getState().activeSessionId !== id) {
        selectSession(id);
      }
    };

    if (routeSessionId !== undefined) {
      // routeSessionId là SLUG, không phải id — ưu tiên tra trong danh sách
      // sidebar đã tải (tức thì, không cần chờ mạng); cache miss (mở thẳng
      // URL/bookmark/reload trước khi fetchSessions xong, hoặc session cũ
      // chưa lazy-load tới) thì hỏi BE qua endpoint by-slug. Slug không tồn
      // tại/không thuộc user này -> bỏ qua im lặng, giữ nguyên state hiện có
      // thay vì crash cả trang.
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

  // KHÔNG đồng bộ chiều store -> URL bằng effect nữa (từng làm vậy và bị
  // lặp vô hạn: effect này đổi URL -> effect URL->store phía trên phản ứng
  // lại -> có thể set lại store -> effect này lại chạy... hai effect tự động
  // "đá" lẫn nhau). Thay vào đó, mọi chỗ THỰC SỰ muốn đổi session (chọn chat
  // ở sidebar, gửi tin đầu tiên tạo session thật, xoá session đang mở, bấm
  // "cuộc trò chuyện mới") tự gọi router.push/replace ngay tại nơi hành động
  // xảy ra — xem các handler bên dưới. Effect URL -> store ở trên vẫn là nơi
  // DUY NHẤT ghi vào store dựa trên URL, nên không còn 2 effect nào tranh
  // nhau quyết định URL/store nữa.
  const navigateToSession = (id: number | null) => {
    if (!id || id <= 0) {
      if (pathname !== "/") router.replace("/");
      return;
    }
    // Session vừa tạo/chọn luôn đã có sẵn (kèm slug) trong chatHistory tại
    // thời điểm này — mọi nơi gọi navigateToSession đều chạy SAU khi store
    // đã ghi session đó vào chatHistory (xem sendMessage/handleSelectSession/
    // handleConfirmDelete). Fallback về `id` chỉ để không vỡ trận nếu lỡ có
    // trường hợp chưa lường tới, thà lộ id còn hơn crash điều hướng.
    const slug = useChatStore
      .getState()
      .chatHistory.find((chat) => chat.id === id)?.slug;
    const target = `/sessions/${slug ?? id}`;
    if (pathname !== target) router.replace(target);
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const handleOpenProfile = () => {
    router.push("/profile");
  };

  // Panel bên phải dùng chung cho citation lẫn attachment (2 state loại trừ
  // nhau) — mở cái này phải đóng cái kia, không thì panel hiện lẫn lộn tiêu
  // đề/nội dung cũ của loại trước đó trong khoảnh khắc chuyển tiếp.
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
  };

  const handleSelectSession = (id: number) => {
    selectSession(id);
    navigateToSession(id);
  };

  const togglePin = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    togglePinStore(id);
  };

  // Thả item đang kéo NGAY TRƯỚC targetChatId trong `list` (list là
  // pinnedChats hoặc recentChats — chỉ sắp xếp trong cùng nhóm ghim/không
  // ghim, không kéo xuyên nhóm vì ghim/bỏ ghim đã có nút riêng).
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

  // Thả vào khoảng trống cuối danh sách — đẩy xuống vị trí cuối cùng của nhóm.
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

  // Bố cục composer kiểu Gemini: chỉ 1 dòng thì icon + textarea + nút gửi
  // nằm NGANG HÀNG; tràn quá 1 dòng mới đưa thanh công cụ XUỐNG dòng riêng
  // bên dưới (xem JSX composer).
  const [isComposerMultiline, setIsComposerMultiline] = useState(false);
  // Đồng bộ với isComposerMultiline nhưng đọc được NGAY trong callback dưới
  // (không lệch pha 1 nhịp như state, vì ResizeObserver có thể bắn nhiều
  // lần liên tiếp trước khi React kịp re-render).
  const isComposerMultilineRef = useRef(false);
  // Bề rộng textarea LÚC ĐANG ở chế độ 1 dòng (hẹp hơn, chừa chỗ cho các
  // icon nằm cùng hàng) — dùng làm bề rộng đo thử cho mirrorRef bên dưới.
  const singleLineWidthRef = useRef(0);
  // Bản sao ẩn (visibility:hidden, position:absolute — không chiếm layout,
  // không hiện ra) của nội dung textarea, LUÔN đo ở đúng bề rộng "1 dòng"
  // (singleLineWidthRef), bất kể textarea thật đang rộng hay hẹp. Bắt buộc
  // phải tách riêng thế này: nếu đo thẳng lên textarea thật thì mỗi lần
  // relayout wide/narrow lại đổi bề rộng, số dòng wrap tính lại có thể đảo
  // ngược kết quả (1 dòng ở bề rộng đầy đủ nhưng 2 dòng ở bề rộng hẹp) ->
  // 1 dòng/nhiều dòng cứ lật qua lật lại vô hạn mỗi khi layout đổi, gây
  // hiện tượng trang giật liên tục lên xuống ngay khi vừa xuống dòng 2.
  const composerMirrorRef = useRef<HTMLDivElement>(null);
  // Cho phép gọi lại đúng hàm đo ở effect [inputValue] bên dưới — xem lý do
  // cần gọi thêm ngoài ResizeObserver ngay tại đó.
  const measureComposerRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = textareaRef.current;
    const mirror = composerMirrorRef.current;
    if (!el || !mirror) return;

    const measure = () => {
      // Chỉ cập nhật lại bề rộng "1 dòng" trong lúc đang thật sự ở chế độ 1
      // dòng (textarea đang hẹp) — nếu đo cả lúc đang nhiều dòng (textarea
      // đang rộng full) sẽ ghi đè sai giá trị, phá vỡ tính ổn định ở trên.
      if (!isComposerMultilineRef.current) {
        const width = el.getBoundingClientRect().width;
        if (width > 0) singleLineWidthRef.current = width;
      }
      if (singleLineWidthRef.current <= 0) return;

      // Copy y NGUYÊN font-size/line-height/padding ĐÃ RESOLVE của textarea
      // thật sang mirror, thay vì lặp lại class Tailwind trên mirror — nếu
      // sau này class font-size của composer đổi (breakpoint khác đi) mà
      // quên sửa theo ở mirror, chiều cao "1 dòng" tính ra sẽ sai lệch với
      // chiều cao thật, khiến composer bị coi là nhiều dòng NGAY CẢ KHI
      // RỖNG. Đọc trực tiếp từ computed style tránh được rủi ro lệch pha đó.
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
      // +1px dung sai làm tròn sub-pixel giữa các trình duyệt.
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

  // Riêng ResizeObserver ở trên là KHÔNG ĐỦ khi đang ở chế độ nhiều dòng:
  // textarea thật lúc này rộng full, nên khi người dùng xoá dần từng ký tự
  // (backspace/delete) — khác với Ctrl+A rồi xoá 1 phát — chiều cao render
  // của nó có thể đã tụt về đúng 1 dòng từ RẤT SỚM (vì rộng nên chứa được
  // nhiều chữ hơn 1 dòng) và đứng yên ở đó cho mọi lần xoá tiếp theo, kể cả
  // xoá tới rỗng — ResizeObserver không còn gì để báo nữa nên không gọi lại
  // measure(), khiến isComposerMultiline bị kẹt ở true dù nội dung đã rỗng.
  // Gọi thẳng measure() mỗi khi inputValue đổi để không phụ thuộc riêng vào
  // việc textarea thật có tự đổi kích thước hay không.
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

  // Chèn tin nhắn cũ hơn vào đầu danh sách mà không làm màn hình giật: đo
  // scrollHeight trước/sau khi DOM cập nhật rồi bù lại scrollTop đúng bằng
  // phần chiều cao vừa thêm vào phía trên, để nội dung đang xem đứng yên.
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

  // Sidebar chỉ NỐI THÊM vào cuối (không chèn đầu như message), nên không
  // cần bù scrollTop — cuộn gần đáy là tải tiếp trang session không ghim
  // cũ hơn.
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
    // Chặn gửi nếu còn file đang upload/resolve (chưa có objectKey) hoặc
    // upload lỗi (phải đợi xong hoặc xoá trước) — KHÁC lỗi đọc nội dung
    // (result.error), file đó vẫn "ready", vẫn gửi được bình thường
    // (fail-soft, AI service tự xử lý phần không đọc được).
    if (!inputValue.trim() || isGenerating || hasBlockingAttachment) return;

    // Gửi tin xong mà mic vẫn đang mở thì tắt luôn — tránh ghi âm "mồ côi"
    // chạy ngầm trong lúc AI trả lời (kết quả nhận diện lúc đó có nối vào
    // đâu cũng vô nghĩa, ô nhập đã được xoá trắng ngay bên dưới).
    if (isVoiceListening) stopVoiceInput();

    const textToSend = inputValue;
    // CHỈ gửi đúng field backend AttachmentDto khai báo (xem
    // types/chat.ts::AttachmentPayload) — gửi nguyên `result` (isImage/error,
    // chỉ để hiện chip) sẽ bị 400 vì ValidationPipe bật forbidNonWhitelisted.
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
          // Blob URL riêng cho bong bóng message vừa gửi — KHÔNG dùng chung
          // với attachmentPreviews của composer vì mảng đó bị revoke ngay khi
          // setAttachments(() => []) chạy bên dưới. chat-store.ts tự lọc field
          // này ra trước khi gửi lên BE (BE không biết field này).
          previewUrl: mimeType.startsWith("image/")
            ? URL.createObjectURL(a.file)
            : undefined,
        };
      });
    setInputValue("");
    setDraft(draftKey, "");
    setAttachments(() => []);
    setAttachmentLimitHit(false);
    await sendMessage(textToSend, attachmentsToSend);
    navigateToSession(useChatStore.getState().activeSessionId);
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

  const handleAttachmentsSelected = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      const room = Math.max(
        MAX_ATTACHMENTS_PER_MESSAGE - attachments.length,
        0,
      );
      const accepted = selected.slice(0, room);
      setAttachmentLimitHit(selected.length > accepted.length);

      const newEntries: ComposerAttachment[] = accepted.map((file) => ({
        localId:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
        file,
        status: "uploading",
        abortController: new AbortController(),
      }));

      setAttachments((prev) => [...prev, ...newEntries]);
      // Upload+resolve NGAY, không đợi Send — xem AiService.resolveAttachment
      // bên BE. Chạy song song giữa các file (không await tuần tự).
      newEntries.forEach((entry) => {
        void uploadOneAttachment(entry);
      });
    }
    // Reset để chọn lại đúng file/ảnh đó ở lần sau vẫn kích hoạt onChange.
    e.target.value = "";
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

  // Preview ảnh cần 1 object URL riêng cho mỗi file — tạo theo attachments
  // hiện có, và PHẢI revoke khi attachments đổi/unmount để không rò rỉ bộ
  // nhớ (object URL giữ tham chiếu tới blob cho tới khi bị revoke tường minh).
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
      // Bỏ marker trích dẫn "[[n]]" (xem CITATION_MARKER_RE, model chèn
      // inline ngay sau câu/mệnh đề — hiển thị trên màn hình thành số bấm
      // được, xem remarkCitationRefs) trước khi copy — người dùng copy câu
      // trả lời để dùng chỗ khác, không cần/không hiểu mấy con số trích dẫn
      // nội bộ này.
      const textToCopy = content
        .replace(CITATION_MARKER_RE, "")
        .replace(/[ \t]{2,}/g, " ");
      await navigator.clipboard.writeText(textToCopy);
      setCopiedMessageId(id);
      setTimeout(() => {
        setCopiedMessageId((current) => (current === id ? null : current));
      }, 1500);
    } catch {
      // Clipboard API có thể bị chặn (context không an toàn, thiếu quyền) —
      // bỏ qua lặng lẽ, không phải lỗi nghiêm trọng cần báo người dùng.
    }
  };

  // "download": mở thẳng URL — BE đã ép Content-Disposition "attachment" nên
  // trình duyệt tự tải về, không cần xử lý gì thêm ở FE. "view": lồng URL đó
  // vào Google Docs Viewer, mở tab mới (không có viewer nhúng sẵn trong app
  // cho tin nhắn chat như trang admin xem tài liệu, nên mở tab mới là hợp lý
  // nhất). Cùng 1 URL BE dùng được cho cả 2 việc — xem
  // ChatMessageExportService.getExportUrl.
  const handleExportMessage = async (
    messageId: string | number,
    mode: "download" | "view",
  ) => {
    if (!activeSessionId) return;

    setExportingMessageId(messageId);
    try {
      const url = await chatService.getMessageExportUrl(
        activeSessionId,
        messageId,
      );
      if (mode === "download") {
        window.open(url, "_blank");
      } else {
        // KHÔNG kèm "embedded=true" — tham số đó chỉ hợp khi nhúng trong
        // <iframe> (như trang admin xem tài liệu), còn ở đây mở hẳn 1 tab
        // mới nên cần bản Google Docs Viewer ĐẦY ĐỦ (có toolbar + nút "Mở
        // bằng Google Tài liệu"), không phải bản rút gọn không toolbar.
        window.open(
          `https://docs.google.com/viewer?url=${encodeURIComponent(url)}`,
          "_blank",
        );
      }
    } catch {
      // Mất mạng/LibreOffice lỗi lúc convert — bỏ qua lặng lẽ giống
      // handleCopyMessage, spinner tắt là người dùng biết để bấm lại.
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

  // Tìm kiếm tương đối: bỏ dấu cả 2 vế nên gõ "luat" vẫn khớp "luật".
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
  // Bong bóng trả lời được tạo rỗng ngay từ đầu rồi điền dần theo SSE — chỉ
  // hiện spinner trước khi có token đầu tiên, tránh spinner nằm thừa dưới
  // chữ đang chảy vào.
  const isWaitingForFirstToken =
    isGenerating &&
    lastMessage?.role === "assistant" &&
    lastMessage.content === "";
  const avatarChar = userName.charAt(0).toUpperCase();
  const avatarUrl = user?.avatarUrl;

  const errorBanner = error ? (
    <div className="mb-3 px-4 py-2.5 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
      <AlertCircle className="w-4 h-4" />
      <p>{error}</p>
    </div>
  ) : null;

  const disclaimer = (
    <div className="text-center mt-3">
      <span className="text-[11px] sm:text-xs text-muted-foreground">
        {t("chat.disclaimer")}
      </span>
    </div>
  );

  const composer = (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-1.5 bg-muted border border-border rounded-3xl p-1.5 sm:p-2 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition-all shadow-sm"
    >
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2 pt-1">
          {attachmentPreviews.map(({ attachment, url }) => {
            const { localId, file, status, result, errorMessage } = attachment;
            // "ready" nhưng result.error có giá trị = đọc nội dung lỗi
            // (fail-soft, KHÔNG chặn gửi) — khác "error" = upload thất bại
            // hẳn (phải xoá/thử lại).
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
                  // next/image không tối ưu được blob: URL cục bộ (chỉ tồn tại
                  // phía client, không phải asset tĩnh/remote) — dùng <img>
                  // thường là lựa chọn đúng ở đây, không phải thiếu sót.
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

      {/* 1 dòng: icon + textarea + nút gửi nằm ngang hàng (giống Gemini).
          Tràn quá 1 dòng: `isComposerMultiline` bật `flex-wrap` + `order-first
          basis-full` cho Textarea để nó tự xuống dòng riêng, đẩy 2 cụm nút
          xuống hàng dưới (justify-between chỉ áp dụng cho HÀNG chứa 2 cụm
          nút vì flexbox tính justify-content theo từng dòng đã wrap riêng
          biệt). Giữ NGUYÊN cấu trúc DOM (chỉ đổi className) giữa 2 trạng
          thái — nếu tách thành 2 nhánh JSX riêng, Textarea sẽ bị unmount/
          remount mỗi lần chuyển 1 dòng <-> nhiều dòng, mất focus/con trỏ
          đang gõ dở. */}
      <div
        className={`flex items-center gap-1 sm:gap-2 ${
          isComposerMultiline ? "flex-wrap justify-between" : ""
        }`}
      >
        <div className="flex items-center gap-0.5 sm:gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            title={t("chat.attachFile")}
            aria-label={t("chat.attachFile")}
            className="rounded-full text-muted-foreground hover:text-foreground hover:bg-accent h-10 w-10"
          >
            <Paperclip className="w-5 h-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => imageInputRef.current?.click()}
            title={t("chat.attachImage")}
            aria-label={t("chat.attachImage")}
            className="rounded-full text-muted-foreground hover:text-foreground hover:bg-accent h-10 w-10"
          >
            <ImageIcon className="w-5 h-5" />
          </Button>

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
                        <span className="hidden sm:inline text-xs font-medium">
                          {labelFor(selected)}
                        </span>
                      </Button>
                    }
                  />
                  <DropdownMenuContent align="start" className="w-64">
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
          autoFocus
          placeholder={t("chat.composerPlaceholder")}
          // text-base md:text-sm (khớp breakpoint "md:" mặc định của
          // Textarea base ở ui/textarea.tsx, không dùng "sm:") — dưới 768px
          // (mọi điện thoại) PHẢI >=16px, nếu không Safari iOS tự động zoom
          // cả trang khi focus vào ô này, vỡ layout mà chỉ pinch zoom ra mới
          // hết. Trước đây dùng "text-sm sm:text-base" (14px dưới 640px) nên
          // vẫn dính zoom trên điện thoại; xem thêm giải thích ở effect đo
          // mirror bên dưới.
          className={`min-h-0 max-h-32 bg-transparent dark:bg-transparent disabled:bg-transparent dark:disabled:bg-transparent border-none focus-visible:ring-0 resize-none px-2 py-1.5 text-base md:text-sm text-foreground outline-none leading-relaxed shadow-none disabled:opacity-100 placeholder:truncate placeholder:overflow-hidden placeholder:whitespace-nowrap ${
            isComposerMultiline ? "order-first basis-full" : "flex-1 min-w-0"
          }`}
          rows={1}
          disabled={isGenerating}
        />
        {/* Bản sao ẩn để đo wrap ổn định ở bề rộng "1 dòng" — xem giải thích
            ở composerMirrorRef. `absolute` đưa nó ra khỏi flex layout (không
            ảnh hưởng các anh em trong hàng), `invisible` để không hiện ra.
            KHÔNG khai class font-size/padding riêng ở đây — effect phía trên
            copy thẳng computed style TỪ Textarea thật sang, để không bao giờ
            lệch nhau dù sau này class của Textarea đổi. */}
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
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90 h-10 w-10 transition-colors"
            >
              <Send className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>
    </form>
  );

  return (
    <div className="flex h-[100dvh] bg-background font-sans text-foreground overflow-hidden w-full relative">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-20 md:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-muted border-r border-border transition-[width,transform] duration-300 ease-in-out overflow-hidden ${
          isSidebarOpen
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full md:w-0 md:translate-x-0 md:border-none"
        } md:relative flex-shrink-0`}
      >
        <div className="w-72 flex flex-col h-full">
          <div className="flex items-center justify-between p-4 h-16">
            <button
              type="button"
              onClick={handleNewConversation}
              title={t("chat.newConversation")}
              className="flex items-center gap-3 rounded-lg -m-1 p-1 transition-colors hover:bg-accent"
            >
              <div className="bg-primary p-1.5 rounded-lg">
                <Scale className="text-primary-foreground w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-foreground">
                Legal AI
              </span>
            </button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8 text-muted-foreground hover:bg-muted-foreground/10"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="px-4 pb-4 mt-2">
            <Button
              onClick={handleNewConversation}
              variant="outline"
              className="w-full justify-start rounded-full bg-background border-border text-foreground hover:bg-muted shadow-sm font-medium h-11"
            >
              <Plus className="w-5 h-5 mr-2 text-muted-foreground" />
              {t("chat.newConversation")}
            </Button>
          </div>

          <div className="px-4 mb-4">
            <div className="relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("chat.searchPlaceholder")}
                className="pl-9 bg-muted-foreground/10 dark:bg-muted-foreground/10 border-transparent rounded-lg text-foreground h-10 focus-visible:ring-primary/50 focus-visible:ring-2"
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

          <div className="p-4 border-t border-border mt-auto">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-lg p-2 -mx-2 text-left transition-colors hover:bg-accent data-open:bg-accent data-open:text-accent-foreground"
                  />
                }
              >
                <Avatar className="h-9 w-9">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                  <AvatarFallback className="bg-primary text-primary-foreground font-bold text-xs">
                    {avatarChar}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden text-left">
                  <span className="truncate text-sm font-semibold text-foreground">
                    {userName}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {user?.role === "admin" ? "Admin" : t("common.user")}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="min-w-56">
                <DropdownMenuItem onClick={handleOpenProfile} className="h-9">
                  <User className="w-4 h-4" />
                  {t("profile.title")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="h-9"
                >
                  <LogOut className="w-4 h-4" />
                  {t("common.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-full relative bg-background">
        <header
          style={{ width: `calc(100% - ${scrollbarWidth}px)` }}
          className="bg-background/90 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center gap-3 z-10 absolute top-0"
        >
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
            className={`font-bold text-foreground text-lg flex items-center gap-2 rounded-lg transition-opacity duration-300 ${
              isSidebarOpen ? "opacity-0 md:hidden" : "opacity-100 block"
            }`}
          >
            <Scale className="text-primary w-5 h-5 hidden md:block" />
            Legal AI
          </button>
          <div className="ml-auto">
            <HeaderMenu />
          </div>
        </header>

        {isNewConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6">
            <div className="w-full max-w-3xl mx-auto text-center mb-6">
              <h1 className="text-2xl sm:text-3xl font-semibold text-foreground mb-2">
                {t("chat.greeting")}, {userName}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {t("chat.welcomeSubtitle")}
              </p>
            </div>

            <div className="w-full max-w-3xl mx-auto">
              {errorBanner}
              {composer}
              {disclaimer}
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
                      <Avatar className="w-8 h-8 sm:w-10 sm:h-10 border border-border bg-primary">
                        {avatarUrl && (
                          <AvatarImage src={avatarUrl} alt={userName} />
                        )}
                        <AvatarFallback className="bg-primary">
                          <User className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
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

                        {/* Đứng riêng NGOÀI bong bóng đỏ (giống ảnh ở trên),
                            không lồng bên trong nữa — thẻ trắng/nền trung tính
                            kiểu ChatGPT lồng trong bong bóng đỏ sẽ vỡ tông màu,
                            đứng riêng mới nổi bật và dễ bấm để xem. */}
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

                        <div className="px-4 sm:px-5 py-3 rounded-2xl bg-primary text-primary-foreground rounded-tr-sm">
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
                    // Trả lời AI hiển thị dạng văn bản thường, không bong bóng/avatar
                    // (theo phong cách các AI chat hiện đại như Claude). Render
                    // markdown vì AI trả lời kèm bullet point (*), in đậm, v.v.
                    <div key={msg.id} className="group pr-2 sm:pr-8">
                      {msg.isStatusPlaceholder ? (
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                          <span className="text-xs sm:text-sm text-muted-foreground font-medium">
                            {msg.content}
                          </span>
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
                      {msg.citations && msg.citations.length > 0 && (
                        <AnswerSources
                          citations={msg.citations}
                          language={msg.language}
                          onOpenCitation={handleOpenCitation}
                        />
                      )}
                      {msg.content.trim() && (
                        <div className="mt-1.5 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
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
                                    <Download className="w-4 h-4" />
                                    {t("chat.exportDownload")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleExportMessage(msg.id, "view")
                                    }
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                    {t("chat.exportViewGoogleDocs")}
                                  </DropdownMenuItem>
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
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

            {/* absolute (không phải flex sibling thường, và KHÔNG sticky bên
                trong main) — luôn nằm đúng đáy cột bất kể main dài hay ngắn
                (sticky chỉ "dính đáy" khi có đủ nội dung để cuộn, đoạn hội
                thoại ngắn sẽ khiến nó trồi lên giữa trang). main vẫn luôn cao
                đúng bằng hết phần còn lại của cột (không mất chỗ vào footer
                nữa) nên thanh cuộn dọc thật của nó vẫn kéo dài hết xuống đáy
                trang; div bọc trong main tự chừa đúng padding-bottom bằng
                chiều cao footer đo được (footerHeight) để không bị đè lên. */}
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

      <AlertDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.logoutDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("common.logoutDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLogout}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t("common.logout")}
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
          {/* Nút đóng tự làm (thay showCloseButton mặc định) — nền tối +
              icon trắng để luôn thấy rõ dù ảnh nền sáng hay tối, nổi hẳn ra
              ngoài góc ảnh cho người không biết bấm ra ngoài vẫn đóng được. */}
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

      {/* Panel xem nguồn trích dẫn / file đính kèm — dùng CHUNG 1 panel cho cả
          2 (activeCitation lẫn activeAttachment, loại trừ nhau — xem
          handleOpenAttachment và các nơi setActiveCitation). 2 kiểu hành vi
          tùy bề rộng màn hình:
          - Từ sm (≥640px) trở lên: ĐẨY layout thật (khung chat thu hẹp lại
            nhường chỗ), là 1 sibling bình thường trong flex row của layout
            chính (giống <aside> sidebar bên trái), không dùng portal/overlay
            mờ nền. Đóng/mở bằng transition width (w-0 <-> w-150/w-180).
          - Dưới sm (điện thoại): KHÔNG đủ chỗ để chia đôi màn hình có nghĩa,
            nên chuyển hẳn sang toàn màn hình (fixed inset-0), trượt vào bằng
            transform thay vì width — object luôn nằm ngoài flex-row bình
            thường (fixed) nên không còn tranh chấp bề rộng với khung chat
            (nguyên nhân gây vỡ layout khi thử ở màn hình hẹp). */}
      <div
        style={
          { "--citation-panel-w": `${citationPanelWidth}px` } as React.CSSProperties
        }
        className={`fixed inset-y-0 right-0 z-40 h-full w-full shrink-0 transform overflow-hidden border-border bg-background shadow-xl transition-transform duration-300 ease-in-out ${
          activeCitation || activeAttachment ? "translate-x-0" : "translate-x-full"
        } sm:static sm:z-auto sm:translate-x-0 sm:shadow-none ${
          isResizingCitationPanel
            ? ""
            : "sm:transition-[width] sm:duration-300 sm:ease-in-out"
        } ${
          activeCitation || activeAttachment
            ? "sm:w-(--citation-panel-w) sm:border-l"
            : "sm:w-0"
        }`}
      >
        <div className="relative flex h-full w-full flex-col sm:w-(--citation-panel-w)">
          {/* Tay kéo đổi bề rộng — chỉ có ý nghĩa từ sm trở lên (dưới sm panel
              chiếm toàn màn hình, không có gì để "kéo rộng thêm"). Vùng bấm
              rộng hơn vạch hiển thị (w-1 giữa vùng w-4) để dễ trúng bằng
              chuột mà không cần canh pixel chính xác. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("chat.resizeCitationPanel")}
            onMouseDown={handleCitationPanelResizeStart}
            className="absolute inset-y-0 left-0 z-10 hidden w-4 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center sm:flex"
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
          {/* scrollbar-gutter: stable — LUÔN chừa sẵn chỗ cho thanh cuộn dọc kể
              cả khi nội dung chưa tràn (chưa cần thanh cuộn thật). Không có
              dòng này, PdfCitationViewer đo bề rộng khả dụng LÚC panel còn
              trống/đang tải (chưa có thanh cuộn) rồi mới vẽ đủ nội dung khiến
              thanh cuộn dọc xuất hiện NGAY SAU ĐÓ — bề rộng thật lúc này hụt
              đi đúng bằng bề ngang thanh cuộn, kích hoạt ResizeObserver vẽ lại
              lần 2 ở kích thước mới NGAY GIỮA LÚC hiệu ứng cuộn tới đoạn trích
              đang chạy dở, tranh chấp vị trí cuộn cuối cùng (cuộn bị lố). */}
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
