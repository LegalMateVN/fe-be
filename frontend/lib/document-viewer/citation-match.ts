// Tìm & cuộn tới đúng đoạn văn bản khớp với 1 citation trong nội dung tài
// liệu đã render ra DOM (DOCX qua docx-preview, TXT render thô). Vì citation
// (xem types/chat.ts) không có số trang/offset — chỉ có nhãn "Điều X" /
// "Khoản Y" / "Điểm Z" và đoạn trích `content` — nên khớp bằng cách tìm
// chính các nhãn/đoạn trích đó ngay trong văn bản đã hiển thị, thay vì dựa
// vào vị trí vật lý trong file gốc.

export interface CitationHints {
  article?: string | null;
  clause?: string | null;
  point?: string | null;
  q?: string | null;
}

interface TextSegment {
  node: Text;
  start: number;
}

export interface FlattenedText {
  text: string;
  segments: TextSegment[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Khoảng trắng/newline trong nhãn tìm kiếm không nhất thiết khớp y hệt với
// khoảng trắng thật trong DOM đã render (docx-preview có thể chèn thêm
// khoảng trắng/thẻ giữa các từ) — thay mọi khoảng trắng trong nhãn bằng
// \s+ để linh hoạt hơn khi so khớp.
function toFlexiblePattern(value: string): string {
  return escapeRegExp(value.trim()).replace(/\s+/g, "\\s+");
}

// Duyệt toàn bộ text node trong `root`, ghép thành 1 chuỗi liền mạch kèm map
// vị trí ký tự -> (text node, offset trong node) để có thể tách/bọc <mark>
// đúng vị trí sau khi tìm thấy match trên chuỗi đã ghép.
export function flattenTextNodes(root: HTMLElement): FlattenedText {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parentTag = node.parentElement?.tagName;
      if (parentTag === "SCRIPT" || parentTag === "STYLE") {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let text = "";
  const segments: TextSegment[] = [];
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (textNode.data) {
      segments.push({ node: textNode, start: text.length });
      text += textNode.data;
    }
    node = walker.nextNode();
  }

  return { text, segments };
}

function locate(
  segments: TextSegment[],
  offset: number,
): { node: Text; localOffset: number } | null {
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    if (segments[i].start <= offset) {
      return { node: segments[i].node, localOffset: offset - segments[i].start };
    }
  }
  return null;
}

// "Điều 1" không được coi là khớp bên trong "Điều 12"/"Điều 10" — chặn bằng
// cách đòi hỏi ký tự theo ngay sau không phải là 1 chữ số nữa (khớp cách làm
// bên AI service, xem ask_service.py _is_citation_referenced).
function isBoundaryOk(text: string, matchEnd: number): boolean {
  const nextChar = text[matchEnd];
  return !nextChar || !/\d/.test(nextChar);
}

export function findCitationMatch(
  flattened: FlattenedText,
  hints: CitationHints,
): { start: number; end: number } | null {
  const { text } = flattened;

  if (hints.article) {
    const pattern = new RegExp(toFlexiblePattern(hints.article), "gi");
    const matches: { index: number; length: number }[] = [];
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text))) {
      const length = match[0].length;
      if (isBoundaryOk(text, match.index + length)) {
        matches.push({ index: match.index, length });
      }
      if (pattern.lastIndex === match.index) pattern.lastIndex += 1;
    }

    if (matches.length > 0) {
      let chosen = matches[0];
      if (hints.clause && matches.length > 1) {
        const clausePattern = new RegExp(toFlexiblePattern(hints.clause), "i");
        const withClause = matches.find((candidate) =>
          clausePattern.test(text.slice(candidate.index, candidate.index + 2000)),
        );
        if (withClause) chosen = withClause;
      }
      return { start: chosen.index, end: chosen.index + chosen.length };
    }
  }

  if (hints.q) {
    const snippet = hints.q.trim().slice(0, 80);
    if (snippet) {
      const pattern = new RegExp(toFlexiblePattern(snippet), "i");
      const match = pattern.exec(text);
      if (match) {
        return { start: match.index, end: match.index + match[0].length };
      }
    }
  }

  return null;
}

// Tách text node tại đúng ranh giới match rồi bọc phần đó trong <mark> — chỉ
// cần xử lý trong phạm vi 1 text node (nhãn "Điều X"/"Khoản Y" luôn nằm gọn
// trong 1 đoạn văn bản liên tục), tránh phải dùng Range đa-node phức tạp.
export function highlightAndScroll(
  flattened: FlattenedText,
  range: { start: number; end: number },
): boolean {
  const located = locate(flattened.segments, range.start);
  if (!located) return false;

  const parent = located.node.parentNode;
  if (!parent) return false;

  let target: Text = located.node;
  if (located.localOffset > 0) {
    target = target.splitText(located.localOffset);
  }
  const matchLength = Math.min(
    range.end - range.start,
    target.data.length,
  );
  if (matchLength < target.data.length) {
    target.splitText(matchLength);
  }

  const mark = document.createElement("mark");
  mark.style.backgroundColor = "rgba(250, 204, 21, 0.45)";
  mark.style.borderRadius = "2px";
  mark.style.padding = "0 1px";
  parent.replaceChild(mark, target);
  mark.appendChild(target);

  mark.scrollIntoView({ behavior: "smooth", block: "center" });
  return true;
}

export function hasCitationHints(hints: CitationHints): boolean {
  return Boolean(hints.article || hints.q);
}
