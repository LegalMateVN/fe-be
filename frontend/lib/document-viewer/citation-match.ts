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
  // Nội dung thật của điều (citation.content) — dùng làm "mỏ neo" để chọn
  // đúng vị trí trong số nhiều chỗ khớp nhãn "Điều N" (xem findBestArticleMatch):
  // nhãn "Điều 1" có thể xuất hiện lặp lại như 1 câu dẫn chiếu ("...quy định
  // tại Điều 1 của Nghị quyết số...") nằm TRƯỚC tiêu đề điều thật trong văn
  // bản, nên không thể cứ lấy chỗ khớp đầu tiên.
  content?: string | null;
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

// citation.clause/point (xem types/chat.ts) luôn có dạng nhãn hiển thị
// "Khoản N" / "Điểm x" (xem LegalChunker._split_article_into_child_chunks
// và _split_clause_into_point_chunks bên AI service) — NHƯNG văn bản luật
// GỐC không viết chữ "Khoản"/"Điểm" trước số, chỉ có "N." / "N)" (khoản) hay
// "x." / "x)" (điểm, chữ cái viết thường) — xem LegalStructureDetector.
// _detect_clause/_detect_point. Tìm nguyên văn "Khoản 1" trong nội dung
// hiển thị sẽ không bao giờ ra, phải bóc lại đúng số/chữ cái thô trước.
function rawClauseNumber(clauseLabel?: string | null): string | null {
  if (!clauseLabel) return null;
  return clauseLabel.replace(/^Khoản\s+/i, "").trim() || null;
}

function rawPointLetter(pointLabel?: string | null): string | null {
  if (!pointLabel) return null;
  return pointLabel.replace(/^Điểm\s+/i, "").trim() || null;
}

// Số chú thích chân trang (vd điểm/khoản từng được sửa đổi bởi luật khác)
// thường được PDF/trình duyệt chèn NGAY GIỮA dấu đóng nhãn ("d)", "1.") và
// nội dung thật, đè luôn mất khoảng trắng đáng lẽ phải có ở đó (vd text-layer
// thực tế là "d)\n3\nNghiêm trị..." thay vì "d) Nghiêm trị..." — xem PDF gốc,
// "3" ở đây là số chú thích, không phải khoảng trắng). Cho phép xen 1 chuỗi
// khoảng trắng/chữ số bất kỳ trước khi đòi hỏi khoảng trắng thật sự — vẫn
// chặn được số tiền dạng "1.000.000" vì "." không nằm trong lớp ký tự này,
// nên gặp ngay dấu chấm thứ 2 sẽ dừng lại và không tìm được khoảng trắng bắt
// buộc phía sau.
const HEADING_TRAILING_NOISE = "[\\s\\d]*\\s";

// Khớp đúng cách LegalStructureDetector._detect_clause nhận diện 1 dòng là
// "đầu khoản": số (có thể bọc ngoặc) rồi "." hoặc ")" rồi khoảng trắng.
// Không đòi hỏi bắt đầu dòng (nội dung render ra DOM, nhất là từ DOCX, mất
// hết ranh giới dòng đáng tin cậy khi ghép text node) — chỉ chặn bị số phía
// trước (khỏi khớp nhầm "1." bên trong "10.") và số tiền dạng "1.000.000"
// (không có khoảng trắng ngay sau dấu chấm).
function findClauseHeading(
  text: string,
  clauseNumber: string,
  from: number,
  to: number,
): { start: number; end: number } | null {
  const pattern = new RegExp(
    `(?<!\\d)\\(?${escapeRegExp(clauseNumber)}\\)?[.)]${HEADING_TRAILING_NOISE}`,
    "g",
  );
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  if (!match || match.index >= to) return null;
  return { start: match.index, end: match.index + match[0].length - 1 };
}

// Tương tự, khớp LegalStructureDetector._detect_point: 1 chữ cái rồi "."
// hoặc ")" rồi khoảng trắng (không bọc ngoặc quanh chữ cái).
function findPointHeading(
  text: string,
  pointLetter: string,
  from: number,
  to: number,
): { start: number; end: number } | null {
  const pattern = new RegExp(
    `(?<![a-zA-ZđĐ])${escapeRegExp(pointLetter)}[.)]${HEADING_TRAILING_NOISE}`,
    "gi",
  );
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  if (!match || match.index >= to) return null;
  return { start: match.index, end: match.index + match[0].length - 1 };
}

// Vị trí bắt đầu của khoản KẾ TIẾP bất kỳ (không quan tâm số mấy) sau `from`
// — dùng làm biên trên khi dò điểm bên trong 1 khoản cụ thể, tránh dò lố
// sang nội dung của khoản sau nếu khoản hiện tại không có đủ điểm cần tìm.
// Giới hạn \d{1,2} (không phải \d+) CÓ CHỦ ĐÍCH: khoản trong luật thực tế
// không bao giờ đánh số quá 2 chữ số, còn PDF xuất từ LibreOffice có thể lặp
// lại nguyên văn 1 chú thích chân trang (footnote) ở đầu trang kế tiếp khi
// chú thích đó nằm sát mép trang (bug phân trang của LibreOffice, gặp ở bản
// 7.4.7.2) — nội dung chú thích thường chứa năm dạng "...năm 2018." ngay
// trước điểm cần tìm, vốn khớp \d+[.)] và cắt cụt vùng tìm kiếm bên dưới
// TRƯỚC khi chạm tới điểm thật (khiến "Điểm đ"/"Điểm e" v.v. không tìm được,
// rơi về đúng vị trí Khoản thay vì Điểm). \d{1,2} không khớp số 4 chữ số như
// "2018" (xem isBoundaryOk/(?<!\d) chặn bắt đầu giữa số) nên tránh được lớp
// lỗi này mà vẫn nhận đúng "2." / "12." của khoản thật.
function findNextClauseBoundary(text: string, from: number): number {
  const pattern = new RegExp(`(?<!\\d)\\d{1,2}[.)]${HEADING_TRAILING_NOISE}`, "g");
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  return match ? match.index : text.length;
}

// Không tự dò "điều kế tiếp" để giới hạn phạm vi tìm khoản — dễ nhầm khi
// điều luật có câu dẫn chiếu điều khác ngay trong nội dung (ví dụ "...theo
// Điều 12 của Luật này..."), vốn cũng khớp pattern "Điều \d+" như 1 điều
// thật. Dùng thẳng 1 khoảng ký tự đủ rộng — điều luật thực tế hiếm khi dài
// hơn ngưỡng này.
const CLAUSE_SEARCH_WINDOW_CHARS = 8000;
const POINT_SEARCH_WINDOW_CHARS = 3000;
const ARTICLE_ANCHOR_MIN_LENGTH = 20;
const ARTICLE_ANCHOR_MAX_LENGTH = 120;
// Khoảng đệm cho phần còn lại của nhãn (". " hay ")" sau số điều) đứng giữa
// chỗ khớp "Điều N" và điểm bắt đầu thân điều thật — không phải khoảng cách
// để "tìm đại đâu đó phía sau". Cố tình hẹp: nếu để rộng (như từng thử với
// vài nghìn ký tự), body/tiêu đề của điều THẬT nằm CÁCH XA phía sau 1 câu
// dẫn chiếu tình cờ trùng nhãn vẫn lọt vào cửa sổ và bị nhận nhầm là khớp,
// vô hiệu hoá hoàn toàn mục đích phân biệt của hàm này.
const ARTICLE_HEADING_GAP_CHARS = 20;



// Bóc phần thân (bỏ nhãn "Điều N" + tiêu đề nếu có) khỏi citation.content để
// làm chuỗi neo nhận diện đúng chỗ khớp — thân điều là phần khó bị trùng lặp
// ở nơi khác trong văn bản (khác với nhãn "Điều N" có thể lặp lại nhiều lần
// dưới dạng dẫn chiếu).
function extractArticleBodyAnchor(content?: string | null): string | null {
  if (!content) return null;
  const withoutLabel = content
    .trim()
    .replace(/^(?:ĐIỀU|Điều|ARTICLE)\s+\d+[a-zA-Z]?\.?\s*/i, "");
  const anchor = withoutLabel.slice(0, ARTICLE_ANCHOR_MAX_LENGTH).trim();
  return anchor.length >= ARTICLE_ANCHOR_MIN_LENGTH ? anchor : null;
}

// Bỏ HẾT khoảng trắng (không chỉ gộp nhiều khoảng trắng thành 1 như
// toFlexiblePattern) trước khi so khớp anchor — bản PDF hiển thị là do
// LibreOffice convert lại từ DOCX/TXT gốc, và việc trích xuất text-layer từ
// PDF đó đôi khi chèn khoảng trắng lạ NGAY GIỮA 1 từ có dấu (vd "đất" ->
// "đ ất") tuỳ font/engine. toFlexiblePattern chỉ linh hoạt ở CHỖ vốn đã có
// khoảng trắng trong anchor (giữa các từ), không cứu được trường hợp này vì
// đây là khoảng trắng chèn thêm ở vị trí anchor gốc KHÔNG có — khớp
// regex theo ký tự literal ngay sau đó sẽ trượt, khiến hàm này luôn lùi về
// matches[0] (sai) dù có anchor. So khớp dạng "bỏ hết khoảng trắng" tránh
// được toàn bộ lớp lỗi này, đổi lại chấp nhận đánh đổi nhỏ: 1 anchor lẽ ra
// phải cách nhau bằng khoảng trắng thật (2 từ khác nhau) và 1 anchor bị dính
// liền do lỗi trích xuất sẽ bị coi là khớp như nhau — chấp nhận được vì
// anchor đủ dài (20-120 ký tự) để việc này khó gây khớp nhầm sang đoạn khác.
function stripWhitespace(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

// Trong số các vị trí khớp nhãn "Điều N", chọn đúng chỗ là tiêu đề điều thật
// (thân điều theo ngay sau khớp với citation.content) thay vì 1 câu dẫn
// chiếu tình cờ chứa cùng nhãn (vd "...quy định tại Điều 1 của Nghị quyết
// số..."). Không tìm được chuỗi neo hoặc không khớp chỗ nào thì lùi về hành
// vi cũ (lấy chỗ khớp đầu tiên) để không làm hỏng các trường hợp đang chạy
// đúng (vd trang xem qua URL query, chưa có content).
function findBestArticleMatch(
  text: string,
  matches: { index: number; length: number }[],
  content?: string | null,
): { index: number; length: number } {
  if (matches.length <= 1) return matches[0];

  const anchor = extractArticleBodyAnchor(content);
  if (!anchor) return matches[0];

  const anchorNormalized = stripWhitespace(anchor);
  const windowLength = anchor.length + ARTICLE_HEADING_GAP_CHARS;
  for (const candidate of matches) {
    const windowStart = candidate.index + candidate.length;
    const window = text.slice(
      windowStart,
      Math.min(windowStart + windowLength, text.length),
    );
    if (stripWhitespace(window).includes(anchorNormalized)) return candidate;
  }

  return matches[0];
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
      const chosen = findBestArticleMatch(text, matches, hints.content ?? hints.q);
      let target = { start: chosen.index, end: chosen.index + chosen.length };

      // Citation trỏ tới 1 khoản/điểm cụ thể bên trong điều này — thu hẹp vị
      // trí cuộn/tô sáng xuống đúng khoản đó (và điểm, nếu có) thay vì luôn
      // dừng ở đầu điều như trước.
      const clauseNumber = rawClauseNumber(hints.clause);
      if (clauseNumber) {
        const clauseMatch = findClauseHeading(
          text,
          clauseNumber,
          target.end,
          Math.min(target.end + CLAUSE_SEARCH_WINDOW_CHARS, text.length),
        );

        if (clauseMatch) {
          target = clauseMatch;

          const pointLetter = rawPointLetter(hints.point);
          if (pointLetter) {
            const nextClauseBoundary = findNextClauseBoundary(text, target.end);
            const pointMatch = findPointHeading(
              text,
              pointLetter,
              target.end,
              Math.min(
                nextClauseBoundary,
                target.end + POINT_SEARCH_WINDOW_CHARS,
                text.length,
              ),
            );
            if (pointMatch) target = pointMatch;
          }
        }
      }

      return target;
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
  options?: { scroll?: boolean },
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
  // Trình duyệt tự áp color mặc định (thường là đen) lên <mark> — text bên
  // trong đây vốn được PdfCitationViewer vẽ trong suốt (lớp text vô hình đè
  // lên canvas, chỉ để tìm kiếm/highlight), nếu không ép lại transparent ở
  // đây thì <mark> sẽ hiện chữ đen đè ngay lên đúng chữ đã vẽ sẵn trên canvas
  // bên dưới, trông như bị lỗi 2 lớp chữ chồng nhau.
  mark.style.color = "transparent";
  parent.replaceChild(mark, target);
  mark.appendChild(target);

  // options.scroll === false: chỉ tô sáng lại, KHÔNG tự cuộn — dùng khi vẽ
  // lại nội dung do người dùng chủ động zoom (xem PdfCitationViewer), tránh
  // giật ngược người dùng về đúng đoạn trích mỗi lần họ bấm +/-, dù trước đó
  // họ đã cuộn đi chỗ khác để đọc.
  if (options?.scroll !== false) {
    mark.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return true;
}

export function hasCitationHints(hints: CitationHints): boolean {
  return Boolean(hints.article || hints.q);
}
